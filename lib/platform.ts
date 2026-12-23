/**
 * lib/platform.ts — réglages de la plateforme (commissions).
 * Les commissions sont stockées en points de base : 500 = 5 %.
 */
import { prisma } from '@/lib/prisma'

export interface Settings {
  ticketFeeBps: number
  cagnotteFeeBps: number
}

export async function getSettings(): Promise<Settings> {
  const s = await prisma.platformSettings.findUnique({ where: { id: 'default' } })
  return { ticketFeeBps: s?.ticketFeeBps ?? 0, cagnotteFeeBps: s?.cagnotteFeeBps ?? 0 }
}

/** Part de la commission sur un montant (arrondie au franc). */
export function feeOf(amount: number, bps: number): number {
  return Math.round((amount * bps) / 10000)
}

export function bpsToPercent(bps: number): string {
  return `${(bps / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`
}
