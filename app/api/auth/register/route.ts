import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { signToken, COOKIE_NAME } from '@/lib/auth'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { UserRole } from '@prisma/client'

const RegisterSchema = z.object({
  phone: z.string().min(8),
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal('')),
  // Le rôle n'est jamais choisi par l'utilisateur : toute inscription publique
  // crée un compte CLIENT. Les organisateurs sont créés par l'administrateur
  // (npm run organizer:create) et les contrôleurs par leur organisateur.
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const data = RegisterSchema.parse(body)

    const existing = await prisma.user.findUnique({ where: { phone: data.phone } })
    if (existing) {
      return NextResponse.json({ error: 'Ce numéro est déjà enregistré' }, { status: 409 })
    }

    const passwordHash = await bcrypt.hash(data.password, 10)
    const user = await prisma.user.create({
      data: { phone: data.phone, name: data.name, email: data.email || undefined, passwordHash, role: UserRole.CLIENT },
    })

    const token = await signToken({ sub: user.id, role: user.role, phone: user.phone, name: user.name })

    const response = NextResponse.json({
      user: { id: user.id, name: user.name, phone: user.phone, role: user.role },
      message: 'Compte créé avec succès',
    }, { status: 201 })

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    })

    return response
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides', details: error.issues }, { status: 400 })
    }
    console.error('[REGISTER]', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
