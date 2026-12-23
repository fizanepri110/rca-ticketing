import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { prisma } from '@/lib/prisma'
import { PaymentMethod, Prisma } from '@prisma/client'
import { getWebhookToken, PaymentUnavailableError } from '@/lib/payments/config'
import { checkOrangeMoneyStatus, type OperatorCheck } from '@/lib/payments/orange-money'
import { checkMoovMoneyStatus } from '@/lib/payments/moov-money'
import { checkCinetPayStatus } from '@/lib/payments/cinetpay'
import { applyContributionResult, applyPaymentResult } from '@/lib/payments/confirm'

function sameToken(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

/**
 * POST /api/payments/webhook?method=orange|moov|cinetpay&token=…
 * ─────────────────────────────────────────────────────────────────────────────
 * Reçoit les notifications de paiement des opérateurs.
 *
 * Sécurité, en deux temps :
 *  1. Le jeton secret (WEBHOOK_API_KEY) doit être présent dans l'URL : il n'est
 *     connu que de nous et de l'opérateur.
 *  2. Le contenu de la notification n'est JAMAIS cru sur parole : on redemande
 *     le statut réel du paiement à l'opérateur avant de valider le billet.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  if (!sameToken(token, getWebhookToken())) {
    console.warn(`[WEBHOOK] Jeton invalide – IP: ${request.headers.get('x-forwarded-for') ?? '?'}`)
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  // Orange/Moov envoient du JSON ; CinetPay envoie un formulaire (x-www-form-urlencoded)
  let payload: Record<string, unknown>
  const raw = await request.text()
  const contentType = request.headers.get('content-type') ?? ''
  try {
    payload = contentType.includes('application/x-www-form-urlencoded')
      ? Object.fromEntries(new URLSearchParams(raw))
      : JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Contenu invalide' }, { status: 400 })
  }

  const orderId = String(payload.orderId ?? payload.order_id ?? payload.cpm_trans_id ?? '')
  if (!orderId) return NextResponse.json({ error: 'orderId manquant' }, { status: 400 })

  // La commande est soit un billet, soit un don de cagnotte
  const ticket = await prisma.ticket.findUnique({
    where: { id: orderId },
    include: { payment: true },
  })
  const contribution = ticket ? null : await prisma.cagnotteContribution.findUnique({ where: { id: orderId } })

  const payment = ticket?.payment
    ? { method: ticket.payment.method, amount: ticket.payment.amount, operatorRef: ticket.payment.operatorRef }
    : contribution
      ? { method: contribution.method, amount: contribution.amount, operatorRef: contribution.operatorRef }
      : null

  if (!payment) {
    console.error(`[WEBHOOK] Commande introuvable pour orderId: ${orderId}`)
    return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
  }

  try {
    // Revérification auprès de l'opérateur
    let check: OperatorCheck
    if (payment.method === PaymentMethod.ORANGE_MONEY) {
      check = await checkOrangeMoneyStatus({
        payToken: payment.operatorRef ?? '',
        orderId,
        amount: payment.amount,
      })
    } else if (payment.method === PaymentMethod.MOOV_MONEY) {
      check = await checkMoovMoneyStatus({ transactionId: payment.operatorRef ?? '', orderId })
    } else if (payment.method === PaymentMethod.CINETPAY) {
      check = await checkCinetPayStatus({ transactionId: payment.operatorRef || orderId })
    } else {
      return NextResponse.json({ error: 'Moyen de paiement non géré' }, { status: 400 })
    }

    if (check.status === 'PENDING') {
      return NextResponse.json({ received: true, status: 'PENDING' })
    }

    // Le montant payé doit correspondre au prix du billet
    if (check.status === 'SUCCESS' && check.amount !== undefined && check.amount !== payment.amount) {
      console.error(`[WEBHOOK] Montant incohérent pour ${orderId} : ${check.amount} ≠ ${payment.amount}`)
      return NextResponse.json({ error: 'Montant incohérent' }, { status: 400 })
    }

    const outcome = contribution
      ? await applyContributionResult({
          contributionId: orderId,
          success: check.status === 'SUCCESS',
          transactionId: check.transactionId,
        })
      : await applyPaymentResult({
          ticketId: orderId,
          success: check.status === 'SUCCESS',
          transactionId: check.transactionId,
          webhookData: payload as Prisma.InputJsonValue,
        })
    console.log(`[WEBHOOK] ${contribution ? 'Don' : 'Billet'} ${orderId} → ${outcome}`)
    return NextResponse.json({ received: true, outcome })
  } catch (error) {
    if (error instanceof PaymentUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('[WEBHOOK ERROR]', error)
    // Code 500 : l'opérateur renverra la notification plus tard
    return NextResponse.json({ error: 'Erreur interne' }, { status: 500 })
  }
}

// Certains opérateurs (dont CinetPay) envoient un GET pour vérifier l'URL
export async function GET() {
  return NextResponse.json({ status: 'ok', service: 'BilletRCA Webhook' })
}
