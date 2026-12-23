import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { isSimulatorEnabled } from '@/lib/payments/config'
import { applyContributionResult, applyPaymentResult } from '@/lib/payments/confirm'
import { z } from 'zod'

const Schema = z.object({
  kind: z.enum(['ticket', 'contribution']).default('ticket'),
  id: z.string().cuid().optional(),
  ticketId: z.string().cuid().optional(), // ancien nom du champ
  success: z.boolean(),
})

/**
 * POST /api/payments/simulate — UNIQUEMENT pour les tests.
 * Désactivé en production sauf si PAYMENT_SIMULATOR=on.
 */
export async function POST(request: NextRequest) {
  if (!isSimulatorEnabled()) {
    return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  }

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  const id = parsed.success ? (parsed.data.id ?? parsed.data.ticketId) : undefined
  if (!parsed.success || !id) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
  const { kind, success } = parsed.data

  // ── Don de cagnotte (le donateur n'a pas de compte) ──────────────────
  if (kind === 'contribution') {
    const c = await prisma.cagnotteContribution.findUnique({ where: { id } })
    if (!c) return NextResponse.json({ error: 'Don introuvable' }, { status: 404 })
    if (!c.operatorRef?.startsWith('SIM_')) {
      return NextResponse.json({ error: 'Ce paiement n\'est pas simulé' }, { status: 400 })
    }
    const outcome = await applyContributionResult({ contributionId: id, success, transactionId: `SIM_TXN_${id}` })
    return NextResponse.json({ outcome })
  }

  // ── Billet : réservé à son acheteur ─────────────────────────────────
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const ticket = await prisma.ticket.findUnique({ where: { id }, include: { payment: true } })
  if (!ticket || ticket.clientId !== session.sub) {
    return NextResponse.json({ error: 'Billet introuvable' }, { status: 404 })
  }
  if (!ticket.payment?.operatorRef?.startsWith('SIM_')) {
    return NextResponse.json({ error: 'Ce paiement n\'est pas simulé' }, { status: 400 })
  }

  const outcome = await applyPaymentResult({ ticketId: id, success, transactionId: `SIM_TXN_${id}` })
  return NextResponse.json({ outcome })
}
