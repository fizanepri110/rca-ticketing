import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { TicketStatus, PaymentStatus } from '@prisma/client'

/**
 * POST /api/payments/webhook
 * Reçoit les notifications de paiement d'Orange Money et Moov Money.
 * Ce endpoint doit être enregistré auprès des opérateurs comme "callback URL".
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text()
    const payload = JSON.parse(rawBody)

    const method = request.nextUrl.searchParams.get('method') ?? 'orange'
    let orderId: string
    let operatorStatus: string
    let transactionId: string

    if (method === 'orange') {
      // Orange Money webhook format
      orderId = payload.orderId
      operatorStatus = payload.status // SUCCESS | FAILED | CANCELLED
      transactionId = payload.txnid
    } else {
      // Moov Money webhook format
      orderId = payload.orderId ?? payload.order_id
      operatorStatus = payload.status ?? payload.transaction_status
      transactionId = payload.transactionId ?? payload.transaction_id
    }

    if (!orderId) {
      return NextResponse.json({ error: 'orderId manquant' }, { status: 400 })
    }

    // Récupérer le ticket (l'orderId est l'ID du ticket)
    const ticket = await prisma.ticket.findUnique({
      where: { id: orderId },
      include: { payment: true },
    })

    if (!ticket) {
      console.error(`[WEBHOOK] Ticket introuvable pour orderId: ${orderId}`)
      return NextResponse.json({ error: 'Ticket introuvable' }, { status: 404 })
    }

    const paymentSuccess = operatorStatus === 'SUCCESS'
    const newTicketStatus = paymentSuccess ? TicketStatus.PAID : TicketStatus.CANCELLED
    const newPaymentStatus = paymentSuccess ? PaymentStatus.SUCCESS : PaymentStatus.FAILED

    // Mise à jour atomique : ticket + paiement + places
    await prisma.$transaction(async (tx) => {
      // Mettre à jour le ticket
      await tx.ticket.update({
        where: { id: orderId },
        data: { status: newTicketStatus },
      })

      // Mettre à jour le paiement
      if (ticket.payment) {
        await tx.payment.update({
          where: { id: ticket.payment.id },
          data: {
            status: newPaymentStatus,
            transactionId: transactionId ?? ticket.payment.transactionId,
            webhookData: payload,
          },
        })
      }

      // Si paiement échoué : remettre la place disponible
      if (!paymentSuccess && ticket.status === TicketStatus.PENDING_PAYMENT) {
        await tx.ticketCategory.update({
          where: { id: ticket.categoryId },
          data: { availableSeats: { increment: 1 } },
        })
      }
    })

    console.log(`[WEBHOOK] Ticket ${orderId} → ${newTicketStatus}`)
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('[WEBHOOK ERROR]', error)
    // Retourner 200 pour éviter les re-envois répétés de l'opérateur
    return NextResponse.json({ received: true, warning: 'Erreur interne' }, { status: 200 })
  }
}

// Certains opérateurs envoient un GET pour vérifier l'URL
export async function GET() {
  return NextResponse.json({ status: 'ok', service: 'BilletRCA Webhook' })
}
