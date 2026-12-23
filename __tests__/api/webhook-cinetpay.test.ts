/**
 * Webhook CinetPay : notification en formulaire, revérifiée auprès de CinetPay.
 */
import { NextRequest } from 'next/server'

process.env.WEBHOOK_API_KEY = 'test-webhook-token-0123456789'

const mockApply = jest.fn(async () => 'PAID')
jest.mock('@/lib/payments/confirm', () => ({
  applyPaymentResult: (...a: unknown[]) => mockApply(...(a as [])),
  applyContributionResult: jest.fn(),
}))
jest.mock('@/lib/payments/orange-money', () => ({ checkOrangeMoneyStatus: jest.fn() }))
jest.mock('@/lib/payments/moov-money', () => ({ checkMoovMoneyStatus: jest.fn() }))
const mockCheck = jest.fn()
jest.mock('@/lib/payments/cinetpay', () => ({ checkCinetPayStatus: (...a: unknown[]) => mockCheck(...a) }))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    ticket: {
      findUnique: jest.fn(async () => ({
        id: 'clxticket0000000000000000',
        payment: { method: 'CINETPAY', amount: 5000, operatorRef: 'clxticket0000000000000000' },
      })),
    },
  },
}))

import { GET, POST } from '@/app/api/payments/webhook/route'

function formReq(fields: Record<string, string>) {
  return new NextRequest(
    `http://localhost/api/payments/webhook?method=cinetpay&token=${process.env.WEBHOOK_API_KEY}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    }
  )
}
const NOTIF = { cpm_site_id: '123', cpm_trans_id: 'clxticket0000000000000000', cpm_amount: '5000', cpm_currency: 'XAF' }

beforeEach(() => jest.clearAllMocks())

it('répond au test de l\'adresse (GET)', async () => {
  const res = await GET()
  expect(res.status).toBe(200)
})

it('lit la notification en formulaire et revérifie auprès de CinetPay', async () => {
  mockCheck.mockResolvedValue({ status: 'SUCCESS', amount: 5000, transactionId: 'OP9' })
  const res = await POST(formReq(NOTIF))
  expect(res.status).toBe(200)
  expect(mockCheck).toHaveBeenCalledWith({ transactionId: 'clxticket0000000000000000' })
  expect(mockApply).toHaveBeenCalledWith(expect.objectContaining({ success: true, transactionId: 'OP9' }))
})

it('laisse en attente tant que le client n\'a pas payé', async () => {
  mockCheck.mockResolvedValue({ status: 'PENDING' })
  const res = await POST(formReq(NOTIF))
  expect((await res.json()).status).toBe('PENDING')
  expect(mockApply).not.toHaveBeenCalled()
})

it('refuse un montant différent du prix', async () => {
  mockCheck.mockResolvedValue({ status: 'SUCCESS', amount: 5, transactionId: 'OP9' })
  const res = await POST(formReq(NOTIF))
  expect(res.status).toBe(400)
  expect(mockApply).not.toHaveBeenCalled()
})
