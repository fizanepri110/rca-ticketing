import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'

// ── DELETE /api/controllers/[id] – retirer un contrôleur (effet immédiat) ──
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }
  const { id } = await params
  const { count } = await prisma.controller.deleteMany({
    where: { id, organizerId: session.sub },
  })
  if (count === 0) return NextResponse.json({ error: 'Contrôleur introuvable' }, { status: 404 })
  return NextResponse.json({ message: 'Contrôleur retiré' })
}
