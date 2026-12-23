import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { CagnotteStatus } from '@prisma/client'
import { z } from 'zod'

const Schema = z.object({ status: z.enum([CagnotteStatus.SUSPENDED, CagnotteStatus.ACTIVE, CagnotteStatus.CLOSED]) })

// ── PATCH /api/admin/cagnottes/[id] — suspendre / réactiver / clôturer ─────
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
  const { id } = await params

  const exists = await prisma.cagnotte.findUnique({ where: { id }, select: { id: true } })
  if (!exists) return NextResponse.json({ error: 'Cagnotte introuvable' }, { status: 404 })

  const updated = await prisma.cagnotte.update({ where: { id }, data: { status: parsed.data.status } })
  console.info(`[ADMIN] ${session.name} → cagnotte ${updated.reference} : ${updated.status}`)
  return NextResponse.json(updated)
}
