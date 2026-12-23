import { newReference, REFERENCE_RE, isOpenForDonations } from '@/lib/cagnottes'
import { feeOf } from '@/lib/platform'

jest.mock('@/lib/prisma', () => ({ prisma: {} }))

it('génère des références lisibles et valides', () => {
  for (let i = 0; i < 200; i++) {
    const r = newReference()
    expect(r).toMatch(REFERENCE_RE)
    expect(r.slice(4)).not.toMatch(/[01OI]/)
  }
})

it('n\'accepte les dons que sur une cagnotte active et non terminée', () => {
  const future = new Date(Date.now() + 60_000)
  expect(isOpenForDonations({ status: 'ACTIVE', endDate: future })).toBe(true)
  expect(isOpenForDonations({ status: 'ACTIVE', endDate: new Date(Date.now() - 1) })).toBe(false)
  expect(isOpenForDonations({ status: 'DRAFT', endDate: future })).toBe(false)
  expect(isOpenForDonations({ status: 'SUSPENDED', endDate: future })).toBe(false)
})

it('calcule la commission en points de base', () => {
  expect(feeOf(10_000, 500)).toBe(500)   // 5 %
  expect(feeOf(10_000, 0)).toBe(0)
  expect(feeOf(1_234, 250)).toBe(31)     // 2,5 % arrondi
})
