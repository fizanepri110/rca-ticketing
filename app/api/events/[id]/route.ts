import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { EventStatus } from '@prisma/client'

// ── GET /api/events/[id] ──────────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const event = await prisma.event.findUnique({
    where: { id, status: EventStatus.PUBLISHED },
    include: {
      organizer: { select: { name: true, phone: true } },
      categories: { orderBy: { sortOrder: 'asc' } },
    },
  })
  if (!event) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
  return NextResponse.json(event)
}

// ── PATCH /api/events/[id] – modifier (ORGANIZER propriétaire) ─────────────────
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const { id } = await params
  const event = await prisma.event.findUnique({ where: { id } })
  if (!event || event.organizerId !== session.sub) {
    return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
  }

  const body = await request.json()
  const updated = await prisma.event.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description,
      date: body.date ? new Date(body.date) : undefined,
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      location: body.location,
      imageUrl: body.imageUrl,
      status: body.status,
    },
    include: { categories: true },
  })

  return NextResponse.json(updated)
}

// ── DELETE /api/events/[id] ───────────────────────────────────────────────────
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const { id } = await params
  const event = await prisma.event.findUnique({ where: { id } })
  if (!event || event.organizerId !== session.sub) {
    return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
  }

  await prisma.event.update({ where: { id }, data: { status: EventStatus.CANCELLED } })
  return NextResponse.json({ message: 'Événement annulé' })
}
