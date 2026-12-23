import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { ApplicationStatus, UserRole } from '@prisma/client'
import { z } from 'zod'

const Schema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().max(1000).optional(),
})

// ── PATCH /api/admin/applications/[id] — valider / refuser un organisateur ─
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
  const { decision, note } = parsed.data
  const { id } = await params

  const app = await prisma.organizerApplication.findUnique({ where: { id }, include: { user: true } })
  if (!app) return NextResponse.json({ error: 'Demande introuvable' }, { status: 404 })
  if (app.status !== ApplicationStatus.PENDING) {
    return NextResponse.json({ error: 'Demande déjà traitée' }, { status: 409 })
  }

  await prisma.$transaction(async (tx) => {
    await tx.organizerApplication.update({
      where: { id },
      data: { status: decision, reviewedById: session.sub, reviewedAt: new Date(), adminNote: note || null },
    })
    // Un compte client validé devient organisateur (jamais un compte admin/contrôleur)
    if (decision === 'APPROVED' && app.user.role === UserRole.CLIENT) {
      await tx.user.update({ where: { id: app.userId }, data: { role: UserRole.ORGANIZER } })
    }
  })
  return NextResponse.json({ ok: true })
}
