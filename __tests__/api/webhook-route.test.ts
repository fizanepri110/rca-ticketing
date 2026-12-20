/**
 * POST /api/payments/webhook — impossible de se déclarer « payé » soi-même.
 */
import { NextRequest } from 'next/server'

process.env.WEBHOOK_API_KEY = 'test-webhook-token-0123456789'

const mockApply = jest.fn(async () => 'PAID')
jest.mock('@/lib/payments/confirm', () => ({ applyPaymentResult: (...a: unknown[]) => mockApply(...(a as [])) }))

const mockCheck = jest.fn()
jest.mock('@/lib/payments/orange-money', () => ({ checkOrangeMoneyStatus: (...a: unknown[]) => mockCheck(...a) }))
jest.mock('@/lib/payments/moov-money', () => ({ checkMoovMoneyStatus: jest.fn() }))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    ticket: {
      findUnique: jest.fn(async () => ({
        id: 'clxticket0000000000000000',
        payment: { method: 'ORANGE_MONEY', amount: 10000, operatorRef: 'PAYTOKEN' },
      })),
    },
  },
}))

import { POST } from '@/app/api/payments/webhook/route'

function req(token: string | null, body: unknown) {
  const url = `http://localhost/api/payments/webhook?method=orange${token !== null ? `&token=${token}` : ''}`
  return new NextRequest(url, { method: 'POST', body: JSON.stringify(body) })
}
const FORGED = { orderId: 'clxticket0000000000000000', status: 'SUCCESS', txnid: 'X' }

beforeEach(() => jest.clearAllMocks())

it('rejette une notification sans jeton', async () => {
  const res = await POST(req(null, FORGED))
  expect(res.status).toBe(401)
  expect(mockApply).not.toHaveBeenCalled()
})

it('rejette une notification avec un mauvais jeton', async () => {
  const res = await POST(req('mauvais', FORGED))
  expect(res.status).toBe(401)
  expect(mockApply).not.toHaveBeenCalled()
})

it("ne croit pas la notification : c'est le statut de l'opérateur qui compte", async () => {
  mockCheck.mockResolvedValue({ status: 'FAILED' })
  const res = await POST(req(process.env.WEBHOOK_API_KEY!, FORGED))
  expect(res.status).toBe(200)
  expect(mockApply).toHaveBeenCalledWith(expect.objectContaining({ success: false }))
})

it("valide le billet quand l'opérateur confirme le paiement", async () => {
  mockCheck.mockResolvedValue({ status: 'SUCCESS', amount: 10000, transactionId: 'TXN1' })
  await POST(req(process.env.WEBHOOK_API_KEY!, FORGED))
  expect(mockApply).toHaveBeenCalledWith(expect.objectContaining({ success: true, transactionId: 'TXN1' }))
})

it('refuse un montant différent du prix du billet', async () => {
  mockCheck.mockResolvedValue({ status: 'SUCCESS', amount: 100 })
  const res = await POST(req(process.env.WEBHOOK_API_KEY!, FORGED))
  expect(res.status).toBe(400)
  expect(mockApply).not.toHaveBeenCalled()
})
