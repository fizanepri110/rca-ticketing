import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { newReference } from '@/lib/cagnottes'
import { CagnotteStatus, Prisma } from '@prisma/client'
import { z } from 'zod'

const CagnotteInputSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(20).max(5000),
  goalAmount: z.number().int().min(1000).max(1_000_000_000),
  endDate: z.string().min(1),
  imageUrl: z.string().url().optional().or(z.literal('')),
  eventId: z.string().cuid().optional().or(z.literal('')),
  /** true = ouverte aux dons tout de suite ; false = brouillon */
  publish: z.boolean().optional(),
})

// ── POST /api/cagnottes — créer une cagnotte (organisateur validé) ─────────
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Ouvrez d\'abord votre espace organisateur' }, { status: 403 })
  }

  const parsed = CagnotteInputSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides', details: parsed.error.issues }, { status: 400 })
  }
  const data = parsed.data

  const endDate = new Date(data.endDate)
  if (Number.isNaN(endDate.getTime()) || endDate <= new Date()) {
    return NextResponse.json({ error: 'La date de fin doit être dans le futur' }, { status: 400 })
  }

  // L'événement lié doit appartenir à l'organisateur
  if (data.eventId) {
    const ev = await prisma.event.findUnique({ where: { id: data.eventId }, select: { organizerId: true } })
    if (!ev || ev.organizerId !== session.sub) {
      return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
    }
  }

  // Référence unique (on réessaie en cas de collision, très improbable)
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const cagnotte = await prisma.cagnotte.create({
        data: {
          organizerId: session.sub,
          title: data.title,
          description: data.description,
          goalAmount: data.goalAmount,
          endDate,
          imageUrl: data.imageUrl || null,
          eventId: data.eventId || null,
          reference: newReference(),
          status: data.publish ? CagnotteStatus.ACTIVE : CagnotteStatus.DRAFT,
        },
      })
      return NextResponse.json(cagnotte, { status: 201 })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue
      console.error('[POST /api/cagnottes]', e)
      return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
    }
  }
  return NextResponse.json({ error: 'Réessayez' }, { status: 500 })
}
