/**
 * POST /api/payments — le QR doit être signé avec le VRAI identifiant du billet
 * (régression : il était signé avec un identifiant provisoire et refusé au scan).
 */
import { NextRequest } from 'next/server'
import { verifySignature } from '@/lib/signing'

const TICKET_ID = 'clxrealticket000000000000'
const EVENT_ID  = 'clxevent00000000000000000'
const CAT_ID    = 'clxcategory00000000000000'

const updates: Array<{ qrCode: string; signature: string }> = []
let seatsLeft = 1

const tx = {
  ticketCategory: {
    updateMany: jest.fn(async () => ({ count: seatsLeft > 0 ? (seatsLeft--, 1) : 0 })),
  },
  ticket: {
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...data, id: TICKET_ID })),
    update: jest.fn(async ({ data }: { data: { qrCode: string; signature: string } }) => {
      updates.push(data)
      return { id: TICKET_ID, eventId: EVENT_ID, ...data }
    }),
  },
  payment: { create: jest.fn() },
}

jest.mock('@/lib/prisma', () => ({
  prisma: {
    ticketCategory: {
      findUnique: jest.fn(async () => ({
        id: CAT_ID, eventId: EVENT_ID, name: 'VIP', price: 10000,
        event: { title: 'Concert', status: 'PUBLISHED', date: new Date(Date.now() + 86400000) },
      })),
    },
    ticket: { count: jest.fn(async () => 0), findMany: jest.fn(async () => []) },
    payment: { update: jest.fn() },
    $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  },
}))

const mockSession = jest.fn()
jest.mock('@/lib/auth', () => ({ getSession: () => mockSession() }))

import { POST } from '@/app/api/payments/route'

function req(body: unknown) {
  return new NextRequest('http://localhost/api/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const BODY = { ticketCategoryId: CAT_ID, eventId: EVENT_ID, method: 'ORANGE_MONEY', customerPhone: '+23675000002' }

beforeEach(() => { updates.length = 0; seatsLeft = 1; jest.clearAllMocks() })

it('refuse un achat sans être connecté', async () => {
  mockSession.mockResolvedValue(null)
  const res = await POST(req(BODY))
  expect(res.status).toBe(401)
})

it('signe le QR avec le vrai identifiant du billet', async () => {
  mockSession.mockResolvedValue({ sub: 'clxclient0000000000000000', role: 'CLIENT' })
  const res = await POST(req(BODY))
  expect(res.status).toBe(201)
  expect(updates).toHaveLength(1)
  const { qrCode, signature } = updates[0]
  expect(verifySignature({ qr: qrCode, id: TICKET_ID, ev: EVENT_ID }, signature)).toBe(true)
})

it('refuse quand il ne reste plus de place', async () => {
  mockSession.mockResolvedValue({ sub: 'clxclient0000000000000000', role: 'CLIENT' })
  seatsLeft = 0
  const res = await POST(req(BODY))
  expect(res.status).toBe(409)
})

it('refuse MTN Money (non pris en charge)', async () => {
  mockSession.mockResolvedValue({ sub: 'clxclient0000000000000000', role: 'CLIENT' })
  const res = await POST(req({ ...BODY, method: 'MTN_MONEY' }))
  expect(res.status).toBe(400)
})
