/**
 * Tests unitaires – lib/qr.ts
 * Lancez avec : npx jest __tests__/lib/qr.test.ts
 */

import {
  generateQRCode,
  computeSignature,
  verifyQRSignature,
  parseQRPayload,
  generateQRImage,
} from '@/lib/qr'

// Données de test
const TICKET_ID = 'clx1234567890abcdefghijk'
const EVENT_ID  = 'clxevent7890abcdefghijkl'

describe('generateQRCode()', () => {
  it('retourne un qrCode UUID v4 et une signature non vide', () => {
    const result = generateQRCode(TICKET_ID, EVENT_ID)

    expect(result.qrCode).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    )
    expect(result.signature).toHaveLength(64) // SHA256 hex = 64 chars
    expect(result.payload).toMatchObject({ id: TICKET_ID, ev: EVENT_ID, v: 1 })
  })

  it('génère des qrCodes différents à chaque appel', () => {
    const a = generateQRCode(TICKET_ID, EVENT_ID)
    const b = generateQRCode(TICKET_ID, EVENT_ID)
    expect(a.qrCode).not.toBe(b.qrCode)
    expect(a.signature).not.toBe(b.signature)
  })
})

describe('verifyQRSignature()', () => {
  it('accepte une signature valide', () => {
    const { qrCode, signature } = generateQRCode(TICKET_ID, EVENT_ID)
    expect(verifyQRSignature(qrCode, TICKET_ID, EVENT_ID, signature)).toBe(true)
  })

  it('rejette une signature falsifiée', () => {
    const { qrCode } = generateQRCode(TICKET_ID, EVENT_ID)
    const fakeSignature = 'a'.repeat(64)
    expect(verifyQRSignature(qrCode, TICKET_ID, EVENT_ID, fakeSignature)).toBe(false)
  })

  it('rejette si le qrCode est différent', () => {
    const { qrCode, signature } = generateQRCode(TICKET_ID, EVENT_ID)
    const otherQR = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
    expect(verifyQRSignature(otherQR, TICKET_ID, EVENT_ID, signature)).toBe(false)
  })

  it('rejette si le ticketId est différent', () => {
    const { qrCode, signature } = generateQRCode(TICKET_ID, EVENT_ID)
    expect(verifyQRSignature(qrCode, 'clxdifferent0000000000000', EVENT_ID, signature)).toBe(false)
  })

  it('rejette si l\'eventId est différent', () => {
    const { qrCode, signature } = generateQRCode(TICKET_ID, EVENT_ID)
    expect(verifyQRSignature(qrCode, TICKET_ID, 'clxdifferentevent000000000', signature)).toBe(false)
  })

  it('rejette une signature hex invalide sans planter', () => {
    const { qrCode } = generateQRCode(TICKET_ID, EVENT_ID)
    expect(verifyQRSignature(qrCode, TICKET_ID, EVENT_ID, 'not-hex!')).toBe(false)
  })

  it('rejette une signature vide', () => {
    const { qrCode } = generateQRCode(TICKET_ID, EVENT_ID)
    expect(verifyQRSignature(qrCode, TICKET_ID, EVENT_ID, '')).toBe(false)
  })
})

describe('parseQRPayload()', () => {
  it('parse un payload valide', () => {
    const raw = JSON.stringify({ qr: 'uuid-v4', id: 'ticket-id', ev: 'event-id', v: 1 })
    const result = parseQRPayload(raw)
    expect(result).toEqual({ qr: 'uuid-v4', id: 'ticket-id', ev: 'event-id', v: 1 })
  })

  it('retourne null pour un JSON invalide', () => {
    expect(parseQRPayload('not-json')).toBeNull()
  })

  it('retourne null si champs manquants', () => {
    expect(parseQRPayload(JSON.stringify({ qr: 'only-qr' }))).toBeNull()
  })

  it('ajoute v:1 si version absente', () => {
    const raw = JSON.stringify({ qr: 'u', id: 'i', ev: 'e' })
    expect(parseQRPayload(raw)?.v).toBe(1)
  })
})

describe('generateQRImage()', () => {
  it('retourne une data URL PNG base64', async () => {
    const { qrCode } = generateQRCode(TICKET_ID, EVENT_ID)
    const dataUrl = await generateQRImage(qrCode, TICKET_ID, EVENT_ID)
    expect(dataUrl).toMatch(/^data:image\/png;base64,/)
    expect(dataUrl.length).toBeGreaterThan(1000) // Image non vide
  })
})
