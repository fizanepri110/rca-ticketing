const mockFind = jest.fn()
jest.mock('@/lib/prisma', () => ({ prisma: { controller: { findUnique: (...a: unknown[]) => mockFind(...a) } } }))

import { canScanEvent } from '@/lib/scan-access'

const ORGA = 'clxorga'
const s = (role: string, sub = 'clxme') => ({ sub, role, phone: '', name: '' }) as never

it("un organisateur ne contrôle que ses propres événements", async () => {
  expect(await canScanEvent(s('ORGANIZER', ORGA), ORGA)).toBe(true)
  expect(await canScanEvent(s('ORGANIZER', 'clxautre'), ORGA)).toBe(false)
})

it("un contrôleur n'est autorisé que s'il est rattaché à l'organisateur", async () => {
  mockFind.mockResolvedValueOnce({ id: 'link' })
  expect(await canScanEvent(s('CONTROLLER'), ORGA)).toBe(true)
  mockFind.mockResolvedValueOnce(null)
  expect(await canScanEvent(s('CONTROLLER'), ORGA)).toBe(false)
})

it('un client ne peut jamais scanner', async () => {
  expect(await canScanEvent(s('CLIENT'), ORGA)).toBe(false)
})
