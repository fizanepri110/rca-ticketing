import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateQRCode } from '@/lib/qr'
import { initOrangeMoneyPayment } from '@/lib/payments/orange-money'
import { initMoovMoneyPayment } from '@/lib/payments/moov-money'
import { TicketStatus, PaymentStatus, PaymentMethod } from '@prisma/client'
import { z } from 'zod'

const InitPaymentSchema = z.object({
  ticketCategoryId: z.string().cuid(),
  eventId: z.string().cuid(),
  method: z.nativeEnum(PaymentMethod),
  customerPhone: z.string().min(8),
  customerName: z.string().min(2),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { ticketCategoryId, eventId, method, customerPhone, customerName } = InitPaymentSchema.parse(body)

    // 1. Vérifier la disponibilité des places
    const category = await prisma.ticketCategory.findUnique({
      where: { id: ticketCategoryId },
      include: { event: { select: { title: true, status: true } } },
    })

    if (!category || category.eventId !== eventId) {
      return NextResponse.json({ error: 'Catégorie introuvable' }, { status: 404 })
    }
    if (category.event.status !== 'PUBLISHED') {
      return NextResponse.json({ error: 'Événement non disponible' }, { status: 400 })
    }
    if (category.availableSeats <= 0) {
      return NextResponse.json({ error: 'Plus de places disponibles dans cette catégorie' }, { status: 409 })
    }

    // 2. Récupérer ou créer l'utilisateur client
    let client = await prisma.user.findUnique({ where: { phone: customerPhone } })
    if (!client) {
      const bcrypt = await import('bcryptjs')
      client = await prisma.user.create({
        data: {
          phone: customerPhone,
          name: customerName,
          passwordHash: await bcrypt.hash(Math.random().toString(36), 8),
          role: 'CLIENT',
        },
      })
    }

    // 3. Créer le ticket avec statut PENDING_PAYMENT (transaction atomique)
    const ticket = await prisma.$transaction(async (tx) => {
      // Re-vérifier la disponibilité dans la transaction
      const cat = await tx.ticketCategory.findUnique({ where: { id: ticketCategoryId } })
      if (!cat || cat.availableSeats <= 0) throw new Error('Plus de places disponibles')

      // Décrémenter les places
      await tx.ticketCategory.update({
        where: { id: ticketCategoryId },
        data: { availableSeats: { decrement: 1 } },
      })

      // Générer le QR code (UUID + signature HMAC)
      const tempId = crypto.randomUUID()
      const { qrCode, signature } = generateQRCode(tempId, eventId)

      // Créer le ticket
      const t = await tx.ticket.create({
        data: {
          clientId: client.id,
          eventId,
          categoryId: ticketCategoryId,
          qrCode,
          signature,
          status: TicketStatus.PENDING_PAYMENT,
        },
      })

      // Créer le paiement en attente
      await tx.payment.create({
        data: {
          ticketId: t.id,
          transactionId: `INIT_${t.id}_${Date.now()}`,
          amount: cat.price,
          method,
          status: PaymentStatus.PENDING,
        },
      })

      return t
    })

    // 4. Initier le paiement auprès de l'opérateur
    let paymentResponse
    if (method === PaymentMethod.ORANGE_MONEY) {
      paymentResponse = await initOrangeMoneyPayment({
        orderId: ticket.id,
        amount: category.price,
        customerPhone,
        reference: `BILLET_RCA_${ticket.id.slice(0, 8).toUpperCase()}`,
      })
    } else {
      paymentResponse = await initMoovMoneyPayment({
        orderId: ticket.id,
        amount: category.price,
        customerPhone,
        description: `Billet ${category.name} – ${category.event.title}`,
      })
    }

    return NextResponse.json({
      ticketId: ticket.id,
      payUrl: (paymentResponse as { payUrl?: string }).payUrl,
      redirectUrl: (paymentResponse as { redirectUrl?: string }).redirectUrl,
      message: 'Paiement initialisé. Vous allez être redirigé.',
    }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides', details: error.issues }, { status: 400 })
    }
    console.error('[POST /api/payments]', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Erreur serveur' }, { status: 500 })
  }
}
