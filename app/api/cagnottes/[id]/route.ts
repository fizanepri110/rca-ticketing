import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { CagnotteStatus } from '@prisma/client'
import { z } from 'zod'

const UpdateSchema = z.object({
  title: z.string().min(3).max(120).optional(),
  description: z.string().min(20).max(5000).optional(),
  goalAmount: z.number().int().min(1000).max(1_000_000_000).optional(),
  endDate: z.string().min(1).optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  eventId: z.string().cuid().optional().or(z.literal('')),
  /** L'organisateur peut publier (ACTIVE), repasser en brouillon ou clôturer */
  status: z.enum([CagnotteStatus.DRAFT, CagnotteStatus.ACTIVE, CagnotteStatus.CLOSED]).optional(),
})

// ── PATCH /api/cagnottes/[id] — modifier sa cagnotte ────────────────────────
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }
  const { id } = await params
  const cagnotte = await prisma.cagnotte.findUnique({ where: { id } })
  if (!cagnotte || cagnotte.organizerId !== session.sub) {
    return NextResponse.json({ error: 'Cagnotte introuvable' }, { status: 404 })
  }
  if (cagnotte.status === CagnotteStatus.SUSPENDED) {
    return NextResponse.json({ error: 'Cette cagnotte est suspendue par l\'équipe BilletRCA. Contactez-nous.' }, { status: 403 })
  }
  if (cagnotte.status === CagnotteStatus.CLOSED) {
    return NextResponse.json({ error: 'Une cagnotte clôturée ne peut plus être modifiée' }, { status: 400 })
  }

  const parsed = UpdateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides', details: parsed.error.issues }, { status: 400 })
  }
  const body = parsed.data

  let endDate: Date | undefined
  if (body.endDate) {
    endDate = new Date(body.endDate)
    if (Number.isNaN(endDate.getTime())) return NextResponse.json({ error: 'Date invalide' }, { status: 400 })
  }
  if (body.status === CagnotteStatus.ACTIVE && (endDate ?? cagnotte.endDate ?? new Date(0)) <= new Date()) {
    return NextResponse.json({ error: 'Choisissez une date de fin dans le futur avant de publier' }, { status: 400 })
  }
  if (body.eventId) {
    const ev = await prisma.event.findUnique({ where: { id: body.eventId }, select: { organizerId: true } })
    if (!ev || ev.organizerId !== session.sub) {
      return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
    }
  }

  const updated = await prisma.cagnotte.update({
    where: { id },
    data: {
      title: body.title,
      description: body.description,
      goalAmount: body.goalAmount,
      endDate,
      imageUrl: body.imageUrl === undefined ? undefined : body.imageUrl || null,
      eventId: body.eventId === undefined ? undefined : body.eventId || null,
      status: body.status,
    },
  })
  return NextResponse.json(updated)
}
