import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { getTotals } from '@/lib/cagnottes'
import { PaymentMethod } from '@prisma/client'
import { z } from 'zod'

const WithdrawalSchema = z.object({
  amount: z.number().int().min(1000),
  justification: z.string().trim().min(20).max(2000),
  proofUrl: z.string().url().optional().or(z.literal('')),
  payoutPhone: z.string().trim().min(8).max(20),
  payoutMethod: z.enum([PaymentMethod.ORANGE_MONEY, PaymentMethod.MOOV_MONEY]),
})

/**
 * POST /api/cagnottes/[id]/withdrawals — l'organisateur demande un retrait.
 * L'argent n'est versé qu'après validation par l'équipe BilletRCA.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }
  const { id } = await params
  const cagnotte = await prisma.cagnotte.findUnique({ where: { id } })
  if (!cagnotte || cagnotte.organizerId !== session.sub) {
    return NextResponse.json({ error: 'Cagnotte introuvable' }, { status: 404 })
  }
  if (cagnotte.status === 'SUSPENDED') {
    return NextResponse.json({ error: 'Cagnotte suspendue : retraits bloqués' }, { status: 403 })
  }

  const parsed = WithdrawalSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides (justification de 20 caractères minimum)', details: parsed.error.issues }, { status: 400 })
  }
  const data = parsed.data

  const totals = await getTotals(id)
  if (data.amount > totals.available) {
    return NextResponse.json(
      { error: `Montant trop élevé : vous pouvez demander au maximum ${totals.available.toLocaleString('fr-FR')} F CFA` },
      { status: 400 }
    )
  }

  const withdrawal = await prisma.cagnotteWithdrawal.create({
    data: {
      cagnotteId: id,
      amount: data.amount,
      justification: data.justification,
      proofUrl: data.proofUrl || null,
      payoutPhone: data.payoutPhone,
      payoutMethod: data.payoutMethod,
      requestedBy: session.sub,
    },
  })
  return NextResponse.json(withdrawal, { status: 201 })
}
