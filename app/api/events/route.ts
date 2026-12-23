import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { EventStatus } from '@prisma/client'
import { z } from 'zod'

const CategorySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().int().min(0),
  totalSeats: z.number().int().min(1),
  color: z.string().optional().default('#6366F1'),
  sortOrder: z.number().int().optional().default(0),
})

const CreateEventSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  date: z.string().datetime({ offset: true }).or(z.string()),
  endDate: z.string().optional(),
  location: z.string().min(3),
  imageUrl: z.string().url().optional().or(z.literal('')),
  categories: z.array(CategorySchema).min(1),
  /** true = en vente tout de suite ; false = brouillon */
  publish: z.boolean().optional(),
})

// ── GET /api/events – liste publique ─────────────────────────────────────────
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const page = parseInt(searchParams.get('page') ?? '1')
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '12'), 50)
  const skip = (page - 1) * limit

  const [events, total] = await Promise.all([
    prisma.event.findMany({
      where: { status: EventStatus.PUBLISHED, date: { gte: new Date() } },
      include: {
        organizer: { select: { name: true } },
        categories: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { date: 'asc' },
      skip,
      take: limit,
    }),
    prisma.event.count({ where: { status: EventStatus.PUBLISHED, date: { gte: new Date() } } }),
  ])

  return NextResponse.json({ events, total, page, pages: Math.ceil(total / limit) })
}

// ── POST /api/events – créer un événement (ORGANIZER) ────────────────────────
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const data = CreateEventSchema.parse(body)
    const start = new Date(data.date)
    if (Number.isNaN(start.getTime()) || start <= new Date()) {
      return NextResponse.json({ error: 'La date de l\'événement doit être dans le futur' }, { status: 400 })
    }

    const event = await prisma.event.create({
      data: {
        title: data.title,
        description: data.description,
        date: new Date(data.date),
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        location: data.location,
        imageUrl: data.imageUrl || undefined,
        status: data.publish ? EventStatus.PUBLISHED : EventStatus.DRAFT,
        organizerId: session.sub,
        categories: {
          create: data.categories.map((cat, i) => ({
            ...cat,
            availableSeats: cat.totalSeats,
            sortOrder: cat.sortOrder ?? i,
          })),
        },
      },
      include: { categories: true },
    })

    return NextResponse.json(event, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides', details: error.issues }, { status: 400 })
    }
    console.error('[POST /api/events]', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
