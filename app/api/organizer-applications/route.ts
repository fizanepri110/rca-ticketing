import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { ApplicationStatus } from '@prisma/client'
import { z } from 'zod'

const Schema = z.object({
  organization: z.string().trim().min(2).max(120),
  motivation: z.string().trim().min(30).max(3000),
})

// ── POST /api/organizer-applications — demander à devenir organisateur ─────
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Connectez-vous d\'abord' }, { status: 401 })
  if (session.role !== 'CLIENT') {
    return NextResponse.json({ error: 'Votre compte a déjà un rôle particulier' }, { status: 400 })
  }

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Décrivez votre projet en au moins 30 caractères', details: parsed.error.issues }, { status: 400 })
  }

  const pending = await prisma.organizerApplication.findFirst({
    where: { userId: session.sub, status: ApplicationStatus.PENDING },
  })
  if (pending) {
    return NextResponse.json({ error: 'Vous avez déjà une demande en cours d\'examen' }, { status: 409 })
  }

  const app = await prisma.organizerApplication.create({
    data: { userId: session.sub, ...parsed.data },
  })
  return NextResponse.json(app, { status: 201 })
}
