import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { isSimulatorEnabled } from '@/lib/payments/config'
import { applyPaymentResult } from '@/lib/payments/confirm'
import { z } from 'zod'

const Schema = z.object({ ticketId: z.string().cuid(), success: z.boolean() })

/**
 * POST /api/payments/simulate — UNIQUEMENT pour les tests.
 * Désactivé en production sauf si PAYMENT_SIMULATOR=on.
 */
export async function POST(request: NextRequest) {
  if (!isSimulatorEnabled()) {
    return NextResponse.json({ error: 'Introuvable' }, { status: 404 })
  }
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
  const { ticketId, success } = parsed.data

  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, include: { payment: true } })
  if (!ticket || ticket.clientId !== session.sub) {
    return NextResponse.json({ error: 'Billet introuvable' }, { status: 404 })
  }
  // On ne simule que les paiements lancés en mode simulation
  if (!ticket.payment?.operatorRef?.startsWith('SIM_')) {
    return NextResponse.json({ error: 'Ce paiement n\'est pas simulé' }, { status: 400 })
  }

  const outcome = await applyPaymentResult({
    ticketId,
    success,
    transactionId: `SIM_TXN_${ticketId}`,
  })
  return NextResponse.json({ outcome })
}
