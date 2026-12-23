import { normalizePhone } from '@/lib/phone'
import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { UserRole } from '@prisma/client'
import { z } from 'zod'

const CreateControllerSchema = z.object({
  phone: z.string().min(8).max(20),
  name: z.string().min(2),
  /** Obligatoire seulement si le numéro n'a pas encore de compte contrôleur */
  password: z.string().min(8).optional().or(z.literal('')),
})

// ── GET /api/controllers – contrôleurs de l'organisateur connecté ───────────
export async function GET() {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }
  const controllers = await prisma.controller.findMany({
    where: { organizerId: session.sub },
    include: { user: { select: { name: true, phone: true } } },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(controllers)
}

// ── POST /api/controllers – ajouter un contrôleur ───────────────────────────
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const parsed = CreateControllerSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Données invalides', details: parsed.error.issues }, { status: 400 })
  }
  const { name, password } = parsed.data
  const phone = normalizePhone(parsed.data.phone)

  const existing = await prisma.user.findUnique({ where: { phone } })
  let userId: string

  if (existing) {
    // On ne transforme jamais un compte client ou organisateur en contrôleur
    if (existing.role !== UserRole.CONTROLLER) {
      return NextResponse.json(
        { error: 'Ce numéro est déjà utilisé par un compte client ou organisateur. Utilisez un autre numéro.' },
        { status: 409 }
      )
    }
    userId = existing.id
  } else {
    if (!password) {
      return NextResponse.json(
        { error: 'Choisissez un mot de passe (8 caractères minimum) pour ce nouveau contrôleur' },
        { status: 400 }
      )
    }
    const user = await prisma.user.create({
      data: { phone, name, role: UserRole.CONTROLLER, passwordHash: await bcrypt.hash(password, 10) },
    })
    userId = user.id
  }

  const link = await prisma.controller.upsert({
    where: { userId_organizerId: { userId, organizerId: session.sub } },
    update: {},
    create: { userId, organizerId: session.sub, phone },
    include: { user: { select: { name: true, phone: true } } },
  })
  return NextResponse.json(link, { status: 201 })
}
