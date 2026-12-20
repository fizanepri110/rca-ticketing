import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { generateQRImage } from '@/lib/qr'
import { TicketStatus } from '@prisma/client'

/**
 * GET /api/tickets/[id] — un billet de l'utilisateur connecté.
 * Le QR code n'est renvoyé que lorsque le billet est payé.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { id } = await params
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      event: { select: { id: true, title: true, date: true, location: true } },
      category: { select: { name: true, color: true, price: true } },
      payment: { select: { status: true, method: true } },
    },
  })
  if (!ticket || ticket.clientId !== session.sub) {
    return NextResponse.json({ error: 'Billet introuvable' }, { status: 404 })
  }

  const showQR = ticket.status === TicketStatus.PAID || ticket.status === TicketStatus.USED
  return NextResponse.json({
    id: ticket.id,
    status: ticket.status,
    event: ticket.event,
    category: ticket.category,
    payment: ticket.payment,
    qrDataUrl: showQR ? await generateQRImage(ticket.qrCode, ticket.id, ticket.eventId) : null,
  })
}
