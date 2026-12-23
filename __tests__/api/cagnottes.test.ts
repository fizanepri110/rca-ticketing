/**
 * Cagnottes : dons sans compte, plafond des retraits, validation des
 * organisateurs et des retraits par l'équipe (rôle ADMIN).
 */
import { NextRequest } from 'next/server'

const db = {
  cagnotte: { findUnique: jest.fn() },
  cagnotteContribution: {
    count: jest.fn(async () => 0),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...data, id: 'clxcontrib0000000000000001' })),
    update: jest.fn(),
    findUnique: jest.fn(async () => ({ status: 'PENDING' })),
    updateMany: jest.fn(async () => ({ count: 1 })),
  },
  cagnotteWithdrawal: {
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ ...data, id: 'w1' })),
    findUnique: jest.fn(),
    updateMany: jest.fn(async () => ({ count: 1 })),
  },
  organizerApplication: { findUnique: jest.fn(), update: jest.fn() },
  user: { update: jest.fn() },
  $transaction: async (fn: (t: unknown) => unknown) => fn(db),
}
jest.mock('@/lib/prisma', () => ({ prisma: db }))

const mockSession = jest.fn()
jest.mock('@/lib/auth', () => ({ getSession: () => mockSession() }))

const mockInit = jest.fn()
jest.mock('@/lib/payments/orange-money', () => ({ initOrangeMoneyPayment: (...a: unknown[]) => mockInit(...a) }))
jest.mock('@/lib/payments/moov-money', () => ({ initMoovMoneyPayment: jest.fn() }))

const mockTotals = jest.fn()
jest.mock('@/lib/cagnottes', () => ({
  ...jest.requireActual('@/lib/cagnottes'),
  getTotals: (id: string) => mockTotals(id),
}))

import { POST as donate } from '@/app/api/cagnottes/[id]/contributions/route'
import { POST as withdraw } from '@/app/api/cagnottes/[id]/withdrawals/route'
import { PATCH as reviewApplication } from '@/app/api/admin/applications/[id]/route'
import { PATCH as reviewWithdrawal } from '@/app/api/admin/withdrawals/[id]/route'

const CAG = 'clxcagnotte00000000000001'
const params = (id: string) => ({ params: Promise.resolve({ id }) })
const req = (body: unknown, method = 'POST') =>
  new NextRequest('http://localhost/x', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

const ACTIVE = { id: CAG, organizerId: 'orga1', status: 'ACTIVE', endDate: new Date(Date.now() + 86_400_000), reference: 'CAG-ABC234', title: 'École' }
const DON = { name: 'Awa', phone: '+23675000000', amount: 2000, method: 'ORANGE_MONEY' }

beforeEach(() => jest.clearAllMocks())

describe('Faire un don', () => {
  it('fonctionne sans compte et renvoie le lien de paiement', async () => {
    db.cagnotte.findUnique.mockResolvedValue(ACTIVE)
    mockInit.mockResolvedValue({ payUrl: 'https://pay/xyz', payToken: 'TOK' })
    mockSession.mockResolvedValue(null)

    const res = await donate(req(DON), params(CAG))
    expect(res.status).toBe(201)
    expect((await res.json()).payUrl).toBe('https://pay/xyz')
    expect(mockInit).toHaveBeenCalledWith(expect.objectContaining({ amount: 2000, kind: 'contribution' }))
    expect(db.cagnotteContribution.update).toHaveBeenCalledWith(expect.objectContaining({ data: { operatorRef: 'TOK' } }))
  })

  it('refuse un don sous le minimum de 500 F CFA', async () => {
    const res = await donate(req({ ...DON, amount: 400 }), params(CAG))
    expect(res.status).toBe(400)
    expect(db.cagnotteContribution.create).not.toHaveBeenCalled()
  })

  it('refuse un don sur une cagnotte terminée', async () => {
    db.cagnotte.findUnique.mockResolvedValue({ ...ACTIVE, endDate: new Date(Date.now() - 1000) })
    const res = await donate(req(DON), params(CAG))
    expect(res.status).toBe(400)
  })

  it('refuse un don sur une cagnotte suspendue', async () => {
    db.cagnotte.findUnique.mockResolvedValue({ ...ACTIVE, status: 'SUSPENDED' })
    expect((await donate(req(DON), params(CAG))).status).toBe(400)
  })

  it('marque le don en échec si l\'opérateur ne répond pas', async () => {
    db.cagnotte.findUnique.mockResolvedValue(ACTIVE)
    mockInit.mockRejectedValue(new Error('timeout'))
    const res = await donate(req(DON), params(CAG))
    expect(res.status).toBe(500)
    expect(db.cagnotteContribution.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }))
  })
})

describe('Demande de retrait', () => {
  const W = { amount: 50_000, justification: 'Achat de 40 tables-bancs pour l\'école', payoutPhone: '+23675000001', payoutMethod: 'ORANGE_MONEY' }

  it('refuse un montant supérieur au disponible', async () => {
    mockSession.mockResolvedValue({ sub: 'orga1', role: 'ORGANIZER' })
    db.cagnotte.findUnique.mockResolvedValue(ACTIVE)
    mockTotals.mockResolvedValue({ collected: 40_000, fee: 0, withdrawn: 0, available: 40_000, donors: 3 })
    const res = await withdraw(req(W), params(CAG))
    expect(res.status).toBe(400)
    expect(db.cagnotteWithdrawal.create).not.toHaveBeenCalled()
  })

  it('accepte un montant disponible', async () => {
    mockSession.mockResolvedValue({ sub: 'orga1', role: 'ORGANIZER' })
    db.cagnotte.findUnique.mockResolvedValue(ACTIVE)
    mockTotals.mockResolvedValue({ collected: 100_000, fee: 5_000, withdrawn: 0, available: 95_000, donors: 9 })
    const res = await withdraw(req(W), params(CAG))
    expect(res.status).toBe(201)
  })

  it('refuse la demande d\'un autre organisateur', async () => {
    mockSession.mockResolvedValue({ sub: 'intrus', role: 'ORGANIZER' })
    db.cagnotte.findUnique.mockResolvedValue(ACTIVE)
    expect((await withdraw(req(W), params(CAG))).status).toBe(404)
  })
})

describe('Espace admin', () => {
  it('un organisateur ne peut pas valider une demande', async () => {
    mockSession.mockResolvedValue({ sub: 'orga1', role: 'ORGANIZER' })
    const res = await reviewApplication(req({ decision: 'APPROVED' }, 'PATCH'), params('app1'))
    expect(res.status).toBe(403)
  })

  it('accepter une demande fait passer le client organisateur', async () => {
    mockSession.mockResolvedValue({ sub: 'admin1', role: 'ADMIN', name: 'Admin' })
    db.organizerApplication.findUnique.mockResolvedValue({ id: 'app1', userId: 'u1', status: 'PENDING', user: { role: 'CLIENT' } })
    const res = await reviewApplication(req({ decision: 'APPROVED' }, 'PATCH'), params('app1'))
    expect(res.status).toBe(200)
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { role: 'ORGANIZER' } })
  })

  it('un retrait refusé ne peut pas être marqué versé', async () => {
    mockSession.mockResolvedValue({ sub: 'admin1', role: 'ADMIN', name: 'Admin' })
    db.cagnotteWithdrawal.findUnique.mockResolvedValue({ id: 'w1', status: 'REJECTED', cagnotteId: CAG })
    const res = await reviewWithdrawal(req({ status: 'PAID' }, 'PATCH'), params('w1'))
    expect(res.status).toBe(409)
  })

  it('la validation est bloquée si les retraits dépassent la collecte', async () => {
    mockSession.mockResolvedValue({ sub: 'admin1', role: 'ADMIN', name: 'Admin' })
    db.cagnotteWithdrawal.findUnique.mockResolvedValue({ id: 'w1', status: 'PENDING', cagnotteId: CAG })
    mockTotals.mockResolvedValue({ collected: 10_000, fee: 500, withdrawn: 12_000, available: 0, donors: 2 })
    const res = await reviewWithdrawal(req({ status: 'APPROVED' }, 'PATCH'), params('w1'))
    expect(res.status).toBe(409)
    expect(db.cagnotteWithdrawal.updateMany).not.toHaveBeenCalled()
  })
})
