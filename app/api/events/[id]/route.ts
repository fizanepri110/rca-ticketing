import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { EventStatus } from '@prisma/client'
import { z } from 'zod'

const UpdateEventSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(10).optional(),
  date: z.string().min(1).optional(),
  endDate: z.string().optional(),
  location: z.string().min(3).optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  status: z.enum([EventStatus.DRAFT, EventStatus.PUBLISHED]).optional(),
})

// ── GET /api/events/[id] ──────────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const event = await prisma.event.findUnique({
    where: { id, status: EventStatus.PUBLISHED },
    include: {
      organizer: { select: { name: true } },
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

  if (event.status === EventStatus.CANCELLED) {
    return NextResponse.json({ error: 'Un événement annulé ne peut plus être modifié' }, { status: 400 })
  }

  const parsed = UpdateEventSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides', details: parsed.error.issues }, { status: 400 })
  }
  const body = parsed.data
  const date = body.date ? new Date(body.date) : undefined
  if (date && Number.isNaN(date.getTime())) {
    return NextResponse.json({ error: 'Date invalide' }, { status: 400 })
  }

  const updated = await prisma.event.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description,
      date,
      endDate: body.endDate ? new Date(body.endDate) : undefined,
      location: body.location,
      imageUrl: body.imageUrl === '' ? null : body.imageUrl,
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
