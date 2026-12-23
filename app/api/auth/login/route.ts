import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { signToken, COOKIE_NAME } from '@/lib/auth'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { normalizePhone } from '@/lib/phone'

const MAX_FAILURES = 5
const LOCK_WINDOW_MS = 15 * 60 * 1000

const LoginSchema = z.object({
  phone: z.string().min(8),
  password: z.string().min(6),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const parsed = LoginSchema.parse(body)
    const phone = normalizePhone(parsed.phone)
    const password = parsed.password

    // Anti force brute : au-delà de MAX_FAILURES échecs récents, on bloque
    const since = new Date(Date.now() - LOCK_WINDOW_MS)
    const recentFailures = await prisma.loginAttempt.count({
      where: { phone, createdAt: { gte: since } },
    })
    if (recentFailures >= MAX_FAILURES) {
      return NextResponse.json(
        { error: 'Trop de tentatives. Réessayez dans 15 minutes.' },
        { status: 429 }
      )
    }

    // Anciens comptes : numéro enregistré tel quel, avant la mise en forme
    const user =
      (await prisma.user.findUnique({ where: { phone } })) ??
      (parsed.phone.trim() !== phone ? await prisma.user.findUnique({ where: { phone: parsed.phone.trim() } }) : null)
    const valid = user ? await bcrypt.compare(password, user.passwordHash) : false
    if (!user || !valid) {
      await prisma.loginAttempt.create({ data: { phone } })
      return NextResponse.json({ error: 'Identifiants incorrects' }, { status: 401 })
    }

    // Connexion réussie : on efface le compteur et les vieilles lignes
    await prisma.loginAttempt.deleteMany({
      where: { OR: [{ phone }, { createdAt: { lt: since } }] },
    })

    const token = await signToken({ sub: user.id, role: user.role, phone: user.phone, name: user.name })

    const response = NextResponse.json({
      user: { id: user.id, name: user.name, phone: user.phone, role: user.role },
      message: 'Connexion réussie',
    })

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 jours
      path: '/',
    })

    return response
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Données invalides', details: error.issues }, { status: 400 })
    }
    console.error('[LOGIN]', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
