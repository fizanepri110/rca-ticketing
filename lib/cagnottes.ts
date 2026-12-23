/**
 * lib/cagnottes.ts — règles métier des cagnottes.
 */
import { randomInt } from 'crypto'
import { prisma } from '@/lib/prisma'
import { CagnotteStatus, PaymentStatus, WithdrawalStatus } from '@prisma/client'
import { feeOf, getSettings } from '@/lib/platform'

/** Montant minimum d'un don, en F CFA. */
export const MIN_CONTRIBUTION = 500
/** Montant maximum d'un don, en F CFA (garde-fou). */
export const MAX_CONTRIBUTION = 5_000_000

// Sans 0/O/1/I pour éviter les confusions à l'oral ou à l'écrit
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newReference(): string {
  let code = ''
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)]
  return `CAG-${code}`
}

export const REFERENCE_RE = /^CAG-[A-Z0-9]{6}$/

/** Une cagnotte accepte-t-elle des dons maintenant ? */
export function isOpenForDonations(c: { status: CagnotteStatus; endDate: Date | null }): boolean {
  return c.status === CagnotteStatus.ACTIVE && (!c.endDate || c.endDate > new Date())
}

export interface CagnotteTotals {
  collected: number      // Dons confirmés
  donors: number         // Nombre de dons confirmés
  fee: number            // Commission BilletRCA sur les dons
  withdrawn: number      // Retraits demandés, validés ou payés (hors refusés)
  available: number      // Ce que l'organisateur peut encore demander
}

export async function getTotals(cagnotteId: string): Promise<CagnotteTotals> {
  const [contrib, withdr, settings] = await Promise.all([
    prisma.cagnotteContribution.aggregate({
      where: { cagnotteId, status: PaymentStatus.SUCCESS },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.cagnotteWithdrawal.aggregate({
      where: { cagnotteId, status: { not: WithdrawalStatus.REJECTED } },
      _sum: { amount: true },
    }),
    getSettings(),
  ])
  const collected = contrib._sum.amount ?? 0
  const fee = feeOf(collected, settings.cagnotteFeeBps)
  const withdrawn = withdr._sum.amount ?? 0
  return {
    collected,
    donors: contrib._count,
    fee,
    withdrawn,
    available: Math.max(0, collected - fee - withdrawn),
  }
}

/** Totaux collectés pour plusieurs cagnottes (listes). */
export async function getCollectedMap(ids: string[]): Promise<Map<string, { collected: number; donors: number }>> {
  if (ids.length === 0) return new Map()
  const rows = await prisma.cagnotteContribution.groupBy({
    by: ['cagnotteId'],
    where: { cagnotteId: { in: ids }, status: PaymentStatus.SUCCESS },
    _sum: { amount: true },
    _count: true,
  })
  return new Map(rows.map((r) => [r.cagnotteId, { collected: r._sum.amount ?? 0, donors: r._count }]))
}

export function daysLeft(endDate: Date | null): number | null {
  if (!endDate) return null
  return Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86_400_000))
}

export function formatXAF(n: number): string {
  return `${n.toLocaleString('fr-FR')} F CFA`
}
