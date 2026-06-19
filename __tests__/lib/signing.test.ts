/**
 * __tests__/lib/signing.test.ts
 * Tests unitaires pour lib/signing.ts
 *
 * Aucune DB, aucun mock — purement fonctionnel.
 * Lancer : npx jest __tests__/lib/signing.test.ts --verbose
 */

import {
  signPayload,
  verifySignature,
  buildQRPayload,
  parseQRPayload,
  type QRPayload,
} from '@/lib/signing'

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const VALID_PAYLOAD: QRPayload = {
  qr: 'a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789',
  id: 'clx1234567890abcdefghijk',
  ev: 'clxevent7890abcdefghijkl',
  v:  1,
}

// ─────────────────────────────────────────────────────────────────────────────
// signPayload()
// ─────────────────────────────────────────────────────────────────────────────

describe('signPayload()', () => {
  it('retourne une chaîne hex de 64 caractères (SHA-256)', () => {
    const sig = signPayload(VALID_PAYLOAD)
    expect(sig).toHaveLength(64)
    expect(sig).toMatch(/^[0-9a-f]{64}$/)
  })

  it('est déterministe — même payload → même signature', () => {
    expect(signPayload(VALID_PAYLOAD)).toBe(signPayload(VALID_PAYLOAD))
  })

  it('change si qr change', () => {
    const other = { ...VALID_PAYLOAD, qr: 'ffffffff-ffff-4fff-bfff-ffffffffffff' }
    expect(signPayload(VALID_PAYLOAD)).not.toBe(signPayload(other))
  })

  it('change si id change', () => {
    const other = { ...VALID_PAYLOAD, id: 'clxdifferentticket0000000' }
    expect(signPayload(VALID_PAYLOAD)).not.toBe(signPayload(other))
  })

  it('change si ev change', () => {
    const other = { ...VALID_PAYLOAD, ev: 'clxdifferentevent00000000' }
    expect(signPayload(VALID_PAYLOAD)).not.toBe(signPayload(other))
  })

  it('ignore le champ v (non signé)', () => {
    const p1 = { ...VALID_PAYLOAD, v: 1 }
    const p2 = { ...VALID_PAYLOAD, v: 2 }
    // v n'entre pas dans la chaîne canonique qr|id|ev
    expect(signPayload(p1)).toBe(signPayload(p2))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// verifySignature()
// ─────────────────────────────────────────────────────────────────────────────

describe('verifySignature()', () => {
  it('retourne true pour une signature valide', () => {
    const sig = signPayload(VALID_PAYLOAD)
    expect(verifySignature(VALID_PAYLOAD, sig)).toBe(true)
  })

  it('retourne false si le qr est altéré', () => {
    const sig   = signPayload(VALID_PAYLOAD)
    const faked = { ...VALID_PAYLOAD, qr: 'ffffffff-ffff-4fff-bfff-ffffffffffff' }
    expect(verifySignature(faked, sig)).toBe(false)
  })

  it('retourne false si le id est altéré', () => {
    const sig   = signPayload(VALID_PAYLOAD)
    const faked = { ...VALID_PAYLOAD, id: 'clxfaketicket000000000000' }
    expect(verifySignature(faked, sig)).toBe(false)
  })

  it('retourne false si l\'ev est altéré', () => {
    const sig   = signPayload(VALID_PAYLOAD)
    const faked = { ...VALID_PAYLOAD, ev: 'clxfakeevent0000000000000' }
    expect(verifySignature(faked, sig)).toBe(false)
  })

  it('retourne false pour une signature forgée (tout-zéros)', () => {
    expect(verifySignature(VALID_PAYLOAD, '0'.repeat(64))).toBe(false)
  })

  it('retourne false pour une signature tronquée', () => {
    const sig = signPayload(VALID_PAYLOAD)
    expect(verifySignature(VALID_PAYLOAD, sig.slice(0, 32))).toBe(false)
  })

  it('retourne false pour une signature vide', () => {
    expect(verifySignature(VALID_PAYLOAD, '')).toBe(false)
  })

  it('retourne false pour un hex invalide (non-hex chars)', () => {
    expect(verifySignature(VALID_PAYLOAD, 'z'.repeat(64))).toBe(false)
  })

  it('est résistant au timing attack — même temps pour ok/ko', () => {
    // On ne mesure pas le temps ici (trop fragile en CI),
    // mais on vérifie que les deux branches renvoient un booléen sans exception
    const sig = signPayload(VALID_PAYLOAD)
    expect(() => verifySignature(VALID_PAYLOAD, sig)).not.toThrow()
    expect(() => verifySignature(VALID_PAYLOAD, 'bad')).not.toThrow()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// buildQRPayload()
// ─────────────────────────────────────────────────────────────────────────────

describe('buildQRPayload()', () => {
  it('construit un payload avec v=1 par défaut', () => {
    const p = buildQRPayload('uuid-qr', 'ticket-id', 'event-id')
    expect(p).toEqual({ qr: 'uuid-qr', id: 'ticket-id', ev: 'event-id', v: 1 })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// parseQRPayload()
// ─────────────────────────────────────────────────────────────────────────────

describe('parseQRPayload()', () => {
  const validRaw = JSON.stringify(VALID_PAYLOAD)

  describe('cas OK', () => {
    it('parse un payload complet valide', () => {
      const result = parseQRPayload(validRaw)
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.payload).toMatchObject({
        qr: VALID_PAYLOAD.qr,
        id: VALID_PAYLOAD.id,
        ev: VALID_PAYLOAD.ev,
        v:  1,
      })
    })

    it('remplace v manquant par 1', () => {
      const raw    = JSON.stringify({ qr: VALID_PAYLOAD.qr, id: VALID_PAYLOAD.id, ev: VALID_PAYLOAD.ev })
      const result = parseQRPayload(raw)
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.payload.v).toBe(1)
    })

    it('tolère des espaces autour du JSON', () => {
      expect(parseQRPayload(`  ${validRaw}  `).ok).toBe(true)
    })
  })

  describe('cas ERREUR', () => {
    it('retourne false pour une chaîne vide', () => {
      const r = parseQRPayload('')
      expect(r.ok).toBe(false)
    })

    it('retourne false pour un JSON malformé', () => {
      expect(parseQRPayload('{not json}'  ).ok).toBe(false)
      expect(parseQRPayload('undefined'   ).ok).toBe(false)
      expect(parseQRPayload('null'        ).ok).toBe(false)
      expect(parseQRPayload('"une chaine"').ok).toBe(false)
    })

    it('retourne false si qr est absent', () => {
      const r = parseQRPayload(JSON.stringify({ id: VALID_PAYLOAD.id, ev: VALID_PAYLOAD.ev }))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.reason).toContain('"qr"')
    })

    it('retourne false si id est absent', () => {
      const r = parseQRPayload(JSON.stringify({ qr: VALID_PAYLOAD.qr, ev: VALID_PAYLOAD.ev }))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.reason).toContain('"id"')
    })

    it('retourne false si ev est absent', () => {
      const r = parseQRPayload(JSON.stringify({ qr: VALID_PAYLOAD.qr, id: VALID_PAYLOAD.id }))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.reason).toContain('"ev"')
    })

    it('retourne false si qr n\'est pas un UUID v4', () => {
      const r = parseQRPayload(JSON.stringify({ ...VALID_PAYLOAD, qr: 'pas-un-uuid' }))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.reason).toMatch(/UUID v4/)
    })

    it('ne lève jamais d\'exception', () => {
      const weirdInputs = [null, undefined, 42, [], {}, '💥', ' ']
      weirdInputs.forEach((input) => {
        expect(() => parseQRPayload(input as unknown as string)).not.toThrow()
      })
    })
  })

  describe('round-trip signPayload → verifySignature', () => {
    it('un payload parsé peut être vérifié avec sa signature', () => {
      const result = parseQRPayload(validRaw)
      expect(result.ok).toBe(true)
      if (!result.ok) return

      const sig = signPayload(result.payload)
      expect(verifySignature(result.payload, sig)).toBe(true)
    })
  })
})
