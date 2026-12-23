import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { generateQRCode } from '@/lib/qr'
import { initOrangeMoneyPayment } from '@/lib/payments/orange-money'
import { initMoovMoneyPayment } from '@/lib/payments/moov-money'
import { initCinetPayPayment, isValidCinetPayAmount } from '@/lib/payments/cinetpay'
import { PaymentUnavailableError } from '@/lib/payments/config'
import { applyPaymentResult, releaseExpiredReservations } from '@/lib/payments/confirm'
import { TicketStatus, PaymentStatus, PaymentMethod, EventStatus } from '@prisma/client'
import { z } from 'zod'

/** Nombre maximum de réservations non payées en même temps par compte. */
const MAX_PENDING_PER_USER = 3

const InitPaymentSchema = z.object({
  ticketCategoryId: z.string().cuid(),
  eventId: z.string().cuid(),
  method: z.enum([PaymentMethod.ORANGE_MONEY, PaymentMethod.MOOV_MONEY, PaymentMethod.CINETPAY]),
  /** Numéro Mobile Money qui paiera (peut différer du numéro du compte) */
  customerPhone: z.string().min(8).max(20),
})

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

/**
 * POST /api/payments
 * Réserve une place (15 min) pour l'utilisateur connecté et lance le paiement.
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Connectez-vous pour acheter un billet' }, { status: 401 })
  }

  let input: z.infer<typeof InitPaymentSchema>
  try {
    input = InitPaymentSchema.parse(await request.json())
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides', details: error.issues }, { status: 400 })
    }
    return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  }
  const { ticketCategoryId, eventId, method, customerPhone } = input

  try {
    // 0. Libérer les places des réservations expirées de cette catégorie
    await releaseExpiredReservations(ticketCategoryId)

    // 1. Vérifier l'événement et la catégorie
    const category = await prisma.ticketCategory.findUnique({
      where: { id: ticketCategoryId },
      include: { event: { select: { title: true, status: true, date: true } } },
    })
    if (!category || category.eventId !== eventId) {
      throw new HttpError(404, 'Catégorie introuvable')
    }
    if (category.event.status !== EventStatus.PUBLISHED || category.event.date < new Date()) {
      throw new HttpError(400, 'Événement non disponible à la vente')
    }
    if (method === PaymentMethod.CINETPAY && !isValidCinetPayAmount(category.price)) {
      throw new HttpError(400, 'Ce billet ne peut pas être payé par CinetPay (prix non multiple de 5 F CFA).')
    }

    // 2. Limiter les réservations en attente (anti-blocage de places)
    const pending = await prisma.ticket.count({
      where: { clientId: session.sub, status: TicketStatus.PENDING_PAYMENT },
    })
    if (pending >= MAX_PENDING_PER_USER) {
      throw new HttpError(429, 'Vous avez déjà des paiements en attente. Terminez-les ou attendez 15 minutes.')
    }

    // 3. Réserver la place et créer le billet (transaction atomique)
    const ticket = await prisma.$transaction(async (tx) => {
      // Décrément conditionnel : impossible de passer sous zéro, même en concurrence
      const { count } = await tx.ticketCategory.updateMany({
        where: { id: ticketCategoryId, availableSeats: { gt: 0 } },
        data: { availableSeats: { decrement: 1 } },
      })
      if (count === 0) throw new HttpError(409, 'Plus de places disponibles dans cette catégorie')

      const created = await tx.ticket.create({
        data: {
          clientId: session.sub,
          eventId,
          categoryId: ticketCategoryId,
          qrCode: crypto.randomUUID(), // provisoire, remplacé ci-dessous
          signature: 'PENDING',
          status: TicketStatus.PENDING_PAYMENT,
        },
      })

      // La signature DOIT utiliser le vrai identifiant du billet, sinon le
      // QR serait refusé au scan.
      const { qrCode, signature } = generateQRCode(created.id, eventId)
      const t = await tx.ticket.update({ where: { id: created.id }, data: { qrCode, signature } })

      await tx.payment.create({
        data: {
          ticketId: t.id,
          transactionId: `INIT_${t.id}`,
          amount: category.price,
          method,
          status: PaymentStatus.PENDING,
        },
      })
      return t
    })

    // 4. Lancer le paiement chez l'opérateur
    try {
      let payUrl: string
      let operatorRef: string
      if (method === PaymentMethod.ORANGE_MONEY) {
        const r = await initOrangeMoneyPayment({
          orderId: ticket.id,
          amount: category.price,
          customerPhone,
          reference: `BILLET_RCA_${ticket.id.slice(-8).toUpperCase()}`,
        })
        payUrl = r.payUrl
        operatorRef = r.payToken
      } else if (method === PaymentMethod.CINETPAY) {
        const r = await initCinetPayPayment({
          orderId: ticket.id,
          amount: category.price,
          customerPhone,
          description: `Billet ${category.name} - ${category.event.title}`,
        })
        payUrl = r.payUrl
        operatorRef = r.operatorRef
      } else {
        const r = await initMoovMoneyPayment({
          orderId: ticket.id,
          amount: category.price,
          customerPhone,
          description: `Billet ${category.name} – ${category.event.title}`,
        })
        payUrl = r.redirectUrl
        operatorRef = r.transactionId
      }

      // On garde la référence opérateur pour revérifier le statut plus tard
      await prisma.payment.update({ where: { ticketId: ticket.id }, data: { operatorRef } })

      return NextResponse.json({
        ticketId: ticket.id,
        payUrl,
        message: 'Paiement initialisé. Vous allez être redirigé.',
      }, { status: 201 })
    } catch (err) {
      // Échec de l'opérateur : on libère la place tout de suite
      await applyPaymentResult({ ticketId: ticket.id, success: false })
      throw err
    }
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    if (error instanceof PaymentUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error('[POST /api/payments]', error)
    return NextResponse.json({ error: 'Erreur lors du paiement. Réessayez.' }, { status: 500 })
  }
}
