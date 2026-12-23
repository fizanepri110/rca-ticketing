import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { initOrangeMoneyPayment } from '@/lib/payments/orange-money'
import { initMoovMoneyPayment } from '@/lib/payments/moov-money'
import { initCinetPayPayment, isValidCinetPayAmount } from '@/lib/payments/cinetpay'
import { PaymentUnavailableError } from '@/lib/payments/config'
import { applyContributionResult } from '@/lib/payments/confirm'
import { isOpenForDonations, MAX_CONTRIBUTION, MIN_CONTRIBUTION } from '@/lib/cagnottes'
import { PaymentMethod, PaymentStatus } from '@prisma/client'
import { z } from 'zod'

/** Nombre maximum de dons en attente de paiement par numéro (anti-abus). */
const MAX_PENDING_PER_PHONE = 5

const ContributionSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(8).max(20),
  amount: z.number().int().min(MIN_CONTRIBUTION).max(MAX_CONTRIBUTION),
  method: z.enum([PaymentMethod.ORANGE_MONEY, PaymentMethod.MOOV_MONEY, PaymentMethod.CINETPAY]),
  isPublic: z.boolean().default(true),
  message: z.string().trim().max(280).optional(),
})

/**
 * POST /api/cagnottes/[id]/contributions — faire un don (sans compte).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const parsed = ContributionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    const onAmount = parsed.error.issues.some((i) => i.path[0] === 'amount')
    return NextResponse.json(
      {
        error: onAmount
          ? `Montant invalide : le don minimum est de ${MIN_CONTRIBUTION} F CFA`
          : 'Vérifiez votre nom et votre numéro de téléphone',
        details: parsed.error.issues,
      },
      { status: 400 }
    )
  }
  const { name, phone, amount, method, isPublic, message } = parsed.data

  if (method === PaymentMethod.CINETPAY && !isValidCinetPayAmount(amount)) {
    return NextResponse.json(
      { error: 'Avec CinetPay, le montant doit être un multiple de 5 F CFA (ex. 1 000, 2 505).' },
      { status: 400 }
    )
  }

  const cagnotte = await prisma.cagnotte.findUnique({ where: { id } })
  if (!cagnotte || !isOpenForDonations(cagnotte)) {
    return NextResponse.json({ error: 'Cette cagnotte n\'accepte pas de dons actuellement' }, { status: 400 })
  }

  const pending = await prisma.cagnotteContribution.count({
    where: {
      contributorPhone: phone,
      status: PaymentStatus.PENDING,
      createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
    },
  })
  if (pending >= MAX_PENDING_PER_PHONE) {
    return NextResponse.json({ error: 'Trop de paiements en attente pour ce numéro. Réessayez plus tard.' }, { status: 429 })
  }

  const contribution = await prisma.cagnotteContribution.create({
    data: {
      cagnotteId: id,
      contributorName: name,
      contributorPhone: phone,
      isPublic,
      amount,
      method,
      message: message || null,
      transactionId: `INIT_${crypto.randomUUID()}`,
    },
  })

  try {
    let payUrl: string
    let operatorRef: string
    if (method === PaymentMethod.ORANGE_MONEY) {
      const r = await initOrangeMoneyPayment({
        orderId: contribution.id,
        amount,
        customerPhone: phone,
        reference: `${cagnotte.reference}_${contribution.id.slice(-6).toUpperCase()}`,
        kind: 'contribution',
      })
      payUrl = r.payUrl
      operatorRef = r.payToken
    } else if (method === PaymentMethod.CINETPAY) {
      const r = await initCinetPayPayment({
        orderId: contribution.id,
        amount,
        customerPhone: phone,
        customerName: name,
        description: `Don ${cagnotte.reference} - ${cagnotte.title}`,
        kind: 'contribution',
      })
      payUrl = r.payUrl
      operatorRef = r.operatorRef
    } else {
      const r = await initMoovMoneyPayment({
        orderId: contribution.id,
        amount,
        customerPhone: phone,
        description: `Don ${cagnotte.reference} – ${cagnotte.title}`.slice(0, 100),
        kind: 'contribution',
      })
      payUrl = r.redirectUrl
      operatorRef = r.transactionId
    }
    await prisma.cagnotteContribution.update({ where: { id: contribution.id }, data: { operatorRef } })
    return NextResponse.json({ contributionId: contribution.id, payUrl }, { status: 201 })
  } catch (error) {
    await applyContributionResult({ contributionId: contribution.id, success: false })
    if (error instanceof PaymentUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('[POST contributions]', error)
    return NextResponse.json({ error: 'Erreur lors du paiement. Réessayez.' }, { status: 500 })
  }
}
