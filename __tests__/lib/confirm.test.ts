/**
 * applyPaymentResult — validation / annulation d'un billet après paiement.
 */
const ticketUpdateMany = jest.fn()
const ticketUpdate = jest.fn()
const paymentUpdate = jest.fn()
const catUpdate = jest.fn()
const catUpdateMany = jest.fn()
let current: Record<string, unknown> | null = null

jest.mock('@/lib/prisma', () => {
  const tx = {
    ticket: { findUnique: async () => current, updateMany: (...a: unknown[]) => ticketUpdateMany(...a), update: (...a: unknown[]) => ticketUpdate(...a) },
    payment: { update: (...a: unknown[]) => paymentUpdate(...a) },
    ticketCategory: { update: (...a: unknown[]) => catUpdate(...a), updateMany: (...a: unknown[]) => catUpdateMany(...a) },
  }
  return { prisma: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } }
})

import { applyPaymentResult } from '@/lib/payments/confirm'

const base = { id: 't1', categoryId: 'c1', payment: { id: 'p1', status: 'PENDING', transactionId: 'INIT' } }
beforeEach(() => { jest.clearAllMocks(); ticketUpdateMany.mockResolvedValue({ count: 1 }) })

it('paiement réussi → billet PAID', async () => {
  current = { ...base, status: 'PENDING_PAYMENT' }
  expect(await applyPaymentResult({ ticketId: 't1', success: true })).toBe('PAID')
  expect(catUpdate).not.toHaveBeenCalled()
})

it('paiement échoué → billet annulé et place libérée', async () => {
  current = { ...base, status: 'PENDING_PAYMENT' }
  expect(await applyPaymentResult({ ticketId: 't1', success: false })).toBe('CANCELLED')
  expect(catUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: { availableSeats: { increment: 1 } } }))
})

it('notification en double → rien ne change', async () => {
  current = { ...base, status: 'PAID' }
  expect(await applyPaymentResult({ ticketId: 't1', success: true })).toBe('ALREADY_DONE')
  expect(paymentUpdate).not.toHaveBeenCalled()
})

it('payé après expiration, place encore libre → billet PAID', async () => {
  current = { ...base, status: 'CANCELLED', payment: { ...base.payment, status: 'FAILED' } }
  catUpdateMany.mockResolvedValue({ count: 1 })
  expect(await applyPaymentResult({ ticketId: 't1', success: true })).toBe('PAID')
})

it('payé après expiration, complet → remboursement nécessaire', async () => {
  current = { ...base, status: 'CANCELLED', payment: { ...base.payment, status: 'FAILED' } }
  catUpdateMany.mockResolvedValue({ count: 0 })
  jest.spyOn(console, 'error').mockImplementation(() => {})
  expect(await applyPaymentResult({ ticketId: 't1', success: true })).toBe('REFUND_NEEDED')
})
