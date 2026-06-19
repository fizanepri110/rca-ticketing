/**
 * __tests__/api/verify-route.test.ts
 * Tests d'intégration — POST /api/tickets/verify
 *
 * Stratégie : mock complet de Prisma + lib/api-key (pas de DB réelle).
 * Chaque `it` teste exactement un cas du tableau de codes.
 *
 * Lancer : npx jest __tests__/api/verify-route.test.ts --verbose
 *
 * Prérequis :
 *   npm install -D jest ts-jest @types/jest jest-environment-node
 *   # jest.config.ts déjà configuré (voir bas de fichier)
 */

import { NextRequest }       from 'next/server'
import { TicketStatus }      from '@prisma/client'
import { signPayload, buildQRPayload } from '@/lib/signing'

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock Prisma
const mockFindUnique = jest.fn()
const mockUpdate     = jest.fn()
const mockTransaction = jest.fn()

jest.mock('@/lib/prisma', () => ({
  prisma: {
    ticket: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      update:     (...args: unknown[]) => mockUpdate(...args),
    },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => mockTransaction(fn),
  },
}))

// Mock api-key → toujours autorisé dans les tests
jest.mock('@/lib/api-key', () => ({
  validateApiKeyOrSession: async () => ({ ok: true, scope: 'scanner' }),
}))

// ─── Import du handler APRÈS les mocks ────────────────────────────────────────
import { POST } from '@/app/api/tickets/verify/route'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TICKET_ID = 'clxticket0000000000000000'
const EVENT_ID  = 'clxevent00000000000000000'
const QR_UUID   = 'a1b2c3d4-e5f6-4789-a012-b3c4d5e6f789'

/** Signature valide calculée avec le secret de test */
const VALID_SIG = signPayload({ qr: QR_UUID, id: TICKET_ID, ev: EVENT_ID })

/** Payload QR encodé dans l'image */
const QR_PAYLOAD = buildQRPayload(QR_UUID, TICKET_ID, EVENT_ID)

/** Événement fictif */
const MOCK_EVENT = {
  id:       EVENT_ID,
  title:    'Gala de Bangui 2025',
  date:     new Date('2025-12-31T20:00:00Z'),
  location: 'Palais des Congrès, Bangui',
}

/** Catégorie fictive */
const MOCK_CATEGORY = { name: 'VIP', color: '#F59E0B' }

/** Holder fictif */
const MOCK_HOLDER = { name: 'Marie Ndoumba', phone: '+23675000002' }

/** Construit un objet ticket mockable */
function mockTicket(status: TicketStatus, overrides: Partial<{
  scannedAt: Date | null
  eventId: string
  signature: string
}> = {}) {
  return {
    id:        TICKET_ID,
    qrCode:    QR_UUID,
    signature: overrides.signature ?? VALID_SIG,
    status,
    eventId:   overrides.eventId ?? EVENT_ID,
    scannedAt: overrides.scannedAt ?? null,
    event:     MOCK_EVENT,
    category:  MOCK_CATEGORY,
    client:    MOCK_HOLDER,
  }
}

/** Construit une NextRequest POST avec le body JSON donné */
function makeRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost:3000/api/tickets/verify', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', 'X-API-Key': 'test-key' },
    body:    JSON.stringify(body),
  })
}

// ─── Reset entre chaque test ──────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks()
  // Par défaut : la transaction exécute le fn passé en arg
  mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      ticket: {
        findUnique: mockFindUnique,
        update:     mockUpdate,
      },
    })
  )
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 1 — TICKET_VALID
// ─────────────────────────────────────────────────────────────────────────────

describe('TICKET_VALID', () => {
  it('retourne status VALID et code TICKET_VALID pour un ticket PAID valide', async () => {
    const ticket = mockTicket(TicketStatus.PAID)

    // Premier findUnique (hors transaction) → ticket trouvé
    mockFindUnique.mockResolvedValueOnce(ticket)
    // findUnique dans la transaction → ticket toujours PAID
    mockFindUnique.mockResolvedValueOnce({ status: TicketStatus.PAID })
    // update → succès
    mockUpdate.mockResolvedValueOnce({ ...ticket, status: TicketStatus.USED })

    const req = makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) })
    const res = await POST(req)
    const data = await res.json()

    expect(data.status).toBe('VALID')
    expect(data.code).toBe('TICKET_VALID')
    expect(data.scannedAt).toBeDefined()
    expect(data.eventInfo).toMatchObject({ title: 'Gala de Bangui 2025' })
    expect(data.holder).toMatchObject({ name: 'Marie Ndoumba' })
    expect(data.ticket?.status).toBe(TicketStatus.USED)
    expect(res.status).toBe(200)
  })

  it('accepte aussi le format Option B (champs séparés)', async () => {
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.PAID))
    mockFindUnique.mockResolvedValueOnce({ status: TicketStatus.PAID })
    mockUpdate.mockResolvedValueOnce({})

    const req = makeRequest({ qrCode: QR_UUID, ticketId: TICKET_ID, eventId: EVENT_ID })
    const res = await POST(req)
    const data = await res.json()

    expect(data.status).toBe('VALID')
    expect(data.code).toBe('TICKET_VALID')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 2 — TICKET_ALREADY_USED
// ─────────────────────────────────────────────────────────────────────────────

describe('TICKET_ALREADY_USED', () => {
  it('retourne ALREADY_USED pour un ticket déjà USED', async () => {
    const scannedAt = new Date('2025-12-31T21:05:00Z')
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.USED, { scannedAt }))

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('ALREADY_USED')
    expect(data.code).toBe('TICKET_ALREADY_USED')
    expect(data.scannedAt).toBe(scannedAt.toISOString())
    expect(data.ticket?.scannedAt).toBe(scannedAt.toISOString())
    // La transaction ne doit PAS être appelée
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 3 — CONCURRENT_SCAN
// ─────────────────────────────────────────────────────────────────────────────

describe('CONCURRENT_SCAN', () => {
  it('détecte un double-scan simultané via la transaction', async () => {
    // Hors transaction : ticket PAID
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.PAID))

    // La transaction va trouver le ticket ALREADY USED (scan concurrent)
    mockTransaction.mockImplementationOnce(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        ticket: {
          findUnique: jest.fn().mockResolvedValueOnce({ status: TicketStatus.USED }),
          update:     jest.fn(),
        },
      }
      return fn(tx)
    })

    // findUnique post-transaction pour récupérer scannedAt
    const concurrentAt = new Date('2025-12-31T21:00:30Z')
    mockFindUnique.mockResolvedValueOnce({ scannedAt: concurrentAt })

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('ALREADY_USED')
    expect(data.code).toBe('CONCURRENT_SCAN')
    expect(data.scannedAt).toBe(concurrentAt.toISOString())
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 4 — SIGNATURE_INVALID
// ─────────────────────────────────────────────────────────────────────────────

describe('SIGNATURE_INVALID', () => {
  it('retourne INVALID si la signature stockée est forgée', async () => {
    const forgedSig = 'a'.repeat(64)
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.PAID, { signature: forgedSig }))

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('SIGNATURE_INVALID')
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })

  it('retourne INVALID si la signature est vide', async () => {
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.PAID, { signature: '' }))

    const res  = await POST(makeRequest({ qrCode: QR_UUID, ticketId: TICKET_ID }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('SIGNATURE_INVALID')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 5 — PAYMENT_PENDING
// ─────────────────────────────────────────────────────────────────────────────

describe('PAYMENT_PENDING', () => {
  it('retourne INVALID + PAYMENT_PENDING pour un ticket en attente de paiement', async () => {
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.PENDING_PAYMENT))

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('PAYMENT_PENDING')
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 6 — TICKET_CANCELLED
// ─────────────────────────────────────────────────────────────────────────────

describe('TICKET_CANCELLED', () => {
  it('retourne INVALID + TICKET_CANCELLED pour un ticket annulé', async () => {
    mockFindUnique.mockResolvedValueOnce(mockTicket(TicketStatus.CANCELLED))

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('TICKET_CANCELLED')
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 7 — EVENT_MISMATCH
// ─────────────────────────────────────────────────────────────────────────────

describe('EVENT_MISMATCH', () => {
  it('retourne INVALID si l\'eventId du QR ne correspond pas au ticket', async () => {
    const WRONG_EVENT = 'clxwrongevent000000000000'

    /**
     * Scénario :
     *  - ticket.eventId   = EVENT_ID    (le vrai événement en base)
     *  - ticket.signature = VALID_SIG   (HMAC calculé avec EVENT_ID → passe la vérif)
     *  - request.eventId  = WRONG_EVENT (l'opérateur scanner se trompe d'événement)
     *
     * Le route fait :
     *   1. verifySignature({ qr, id, ev: ticket.eventId=EVENT_ID }, VALID_SIG) → true ✓
     *   2. request.eventId(WRONG_EVENT) !== ticket.eventId(EVENT_ID) → EVENT_MISMATCH ✓
     */
    mockFindUnique.mockResolvedValueOnce(
      mockTicket(TicketStatus.PAID)   // signature = VALID_SIG, eventId = EVENT_ID
    )

    const req  = makeRequest({ qrCode: QR_UUID, ticketId: TICKET_ID, eventId: WRONG_EVENT })
    const res  = await POST(req)
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('EVENT_MISMATCH')
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 8 — TICKET_NOT_FOUND
// ─────────────────────────────────────────────────────────────────────────────

describe('TICKET_NOT_FOUND', () => {
  it('retourne INVALID si le ticket n\'existe pas en base', async () => {
    mockFindUnique.mockResolvedValueOnce(null)

    const res  = await POST(makeRequest({ qrPayload: JSON.stringify(QR_PAYLOAD) }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('TICKET_NOT_FOUND')
    expect(mockTransaction).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 9 — QR_PAYLOAD_MALFORMED
// ─────────────────────────────────────────────────────────────────────────────

describe('QR_PAYLOAD_MALFORMED', () => {
  const malformedCases = [
    { label: 'JSON invalide',      qrPayload: '{not json}'      },
    { label: 'chaîne vide',        qrPayload: ''                },
    { label: 'champ qr manquant',  qrPayload: JSON.stringify({ id: TICKET_ID, ev: EVENT_ID }) },
    { label: 'qr pas un UUID',     qrPayload: JSON.stringify({ qr: 'pas-un-uuid', id: TICKET_ID, ev: EVENT_ID }) },
  ]

  malformedCases.forEach(({ label, qrPayload }) => {
    it(`retourne INVALID + QR_PAYLOAD_MALFORMED pour : ${label}`, async () => {
      const res  = await POST(makeRequest({ qrPayload }))
      const data = await res.json()

      expect(data.status).toBe('INVALID')
      expect(data.code).toBe('QR_PAYLOAD_MALFORMED')
      expect(mockFindUnique).not.toHaveBeenCalled()
      expect(res.status).toBe(200)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// CAS 10 — VALIDATION_ERROR (body malformé)
// ─────────────────────────────────────────────────────────────────────────────

describe('VALIDATION_ERROR', () => {
  it('retourne INVALID si qrCode n\'est pas un UUID', async () => {
    const res  = await POST(makeRequest({ qrCode: 'pas-uuid', ticketId: TICKET_ID }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('VALIDATION_ERROR')
    expect(res.status).toBe(200)
  })

  it('retourne INVALID si ticketId n\'est pas un CUID', async () => {
    const res  = await POST(makeRequest({ qrCode: QR_UUID, ticketId: 'not-cuid' }))
    const data = await res.json()

    expect(data.status).toBe('INVALID')
    expect(data.code).toBe('VALIDATION_ERROR')
  })
})
