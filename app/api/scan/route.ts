import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { verifyQRSignature } from '@/lib/qr'
import { TicketStatus } from '@prisma/client'
import type { ScanResultDTO } from '@/types'
import { z } from 'zod'

const ScanSchema = z.object({
  qrCode: z.string().uuid(),
  ticketId: z.string().cuid(),
  eventId: z.string().cuid(),
})

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session || !['CONTROLLER', 'ORGANIZER'].includes(session.role)) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { qrCode, ticketId, eventId } = ScanSchema.parse(body)

    // 1. Récupérer le ticket
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId, qrCode },
      include: {
        client: { select: { name: true, phone: true } },
        event: { select: { title: true, date: true, location: true } },
        category: { select: { name: true, color: true } },
      },
    })

    if (!ticket) {
      const result: ScanResultDTO = { valid: false, message: 'Ticket introuvable – QR code invalide' }
      return NextResponse.json(result, { status: 200 })
    }

    // 2. Vérifier la signature cryptographique
    const signatureValid = verifyQRSignature(qrCode, ticketId, eventId, ticket.signature)
    if (!signatureValid) {
      const result: ScanResultDTO = { valid: false, message: 'Signature invalide – ticket potentiellement falsifié' }
      return NextResponse.json(result, { status: 200 })
    }

    // 3. Vérifier que le ticket est pour le bon événement
    if (ticket.eventId !== eventId) {
      const result: ScanResultDTO = { valid: false, message: 'Ce ticket n\'est pas valide pour cet événement' }
      return NextResponse.json(result, { status: 200 })
    }

    // 4. Vérifier le statut
    if (ticket.status === TicketStatus.USED) {
      const result: ScanResultDTO = {
        valid: false,
        message: `Ticket déjà utilisé le ${new Date(ticket.scannedAt!).toLocaleString('fr-FR')}`,
        ticket: { id: ticket.id, status: ticket.status, scannedAt: ticket.scannedAt },
        event: ticket.event,
        category: ticket.category,
        holder: ticket.client,
      }
      return NextResponse.json(result, { status: 200 })
    }

    if (ticket.status !== TicketStatus.PAID) {
      const result: ScanResultDTO = {
        valid: false,
        message: ticket.status === TicketStatus.PENDING_PAYMENT
          ? 'Paiement non confirmé'
          : 'Ticket annulé ou non valide',
      }
      return NextResponse.json(result, { status: 200 })
    }

    // 5. Marquer le ticket comme USED
    const now = new Date()
    await prisma.ticket.update({
      where: { id: ticketId },
      data: { status: TicketStatus.USED, scannedAt: now, scannedBy: session.sub },
    })

    const result: ScanResultDTO = {
      valid: true,
      message: 'Ticket valide – accès autorisé',
      ticket: { id: ticket.id, status: TicketStatus.USED, scannedAt: now },
      event: ticket.event,
      category: ticket.category,
      holder: ticket.client,
    }
    return NextResponse.json(result, { status: 200 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ valid: false, message: 'Format QR code invalide' }, { status: 200 })
    }
    console.error('[POST /api/scan]', error)
    return NextResponse.json({ valid: false, message: 'Erreur serveur lors de la validation' }, { status: 200 })
  }
}
