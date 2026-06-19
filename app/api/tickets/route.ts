import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { generateQRImage } from '@/lib/qr'

// ── GET /api/tickets – tickets de l'utilisateur connecté ─────────────────────
export async function GET(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const { searchParams } = request.nextUrl

  if (session.role === 'CLIENT') {
    const tickets = await prisma.ticket.findMany({
      where: { clientId: session.sub },
      include: {
        event: { select: { title: true, date: true, location: true, imageUrl: true } },
        category: { select: { name: true, color: true } },
        payment: { select: { amount: true, method: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(tickets)
  }

  if (session.role === 'ORGANIZER') {
    const eventId = searchParams.get('eventId')
    const tickets = await prisma.ticket.findMany({
      where: {
        event: { organizerId: session.sub },
        ...(eventId ? { eventId } : {}),
      },
      include: {
        client: { select: { name: true, phone: true } },
        category: { select: { name: true, color: true } },
        payment: { select: { amount: true, method: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    return NextResponse.json(tickets)
  }

  return NextResponse.json({ error: 'Accès non autorisé' }, { status: 403 })
}

// ── GET /api/tickets/[id]/qr – image QR du ticket ────────────────────────────
// (accessible via /api/tickets?qr=ticketId pour éviter une route imbriquée)
export async function HEAD(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

  const ticketId = request.nextUrl.searchParams.get('qr')
  if (!ticketId) return NextResponse.json({ error: 'ID manquant' }, { status: 400 })

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId, clientId: session.sub },
  })
  if (!ticket) return NextResponse.json({ error: 'Ticket introuvable' }, { status: 404 })

  const qrImage = await generateQRImage(ticket.qrCode, ticket.id, ticket.eventId)
  return NextResponse.json({ qrDataUrl: qrImage })
}
