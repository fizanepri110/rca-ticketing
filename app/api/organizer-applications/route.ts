import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, signToken, COOKIE_NAME } from '@/lib/auth'
import { ApplicationStatus, UserRole } from '@prisma/client'
import { z } from 'zod'

const Schema = z.object({
  organization: z.string().trim().max(120).optional(),
})

/**
 * POST /api/organizer-applications — devenir organisateur, tout de suite.
 * ─────────────────────────────────────────────────────────────────────────────
 * Plus de validation préalable : le compte devient organisateur immédiatement
 * et peut créer événements et cagnottes. L'admin garde la main sur l'argent
 * (retraits validés dans /admin) et peut suspendre une cagnotte.
 * Une trace est gardée dans organizer_applications (statut APPROVED).
 * Le jeton de connexion est renouvelé : pas besoin de se reconnecter.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'Connectez-vous d\'abord' }, { status: 401 })

  const parsed = Schema.safeParse(await request.json().catch(() => ({})))
  const organization = (parsed.success && parsed.data.organization) || ''

  const user = await prisma.user.findUnique({ where: { id: session.sub } })
  if (!user) return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 })
  if (user.role !== UserRole.CLIENT && user.role !== UserRole.ORGANIZER) {
    return NextResponse.json({ error: 'Votre compte a déjà un rôle particulier' }, { status: 400 })
  }

  const updated = user.role === UserRole.ORGANIZER
    ? user
    : await prisma.$transaction(async (tx) => {
        await tx.organizerApplication.create({
          data: {
            userId: user.id,
            organization: organization || user.name,
            motivation: 'Activation directe depuis le site',
            status: ApplicationStatus.APPROVED,
            reviewedAt: new Date(),
          },
        })
        return tx.user.update({ where: { id: user.id }, data: { role: UserRole.ORGANIZER } })
      })

  const token = await signToken({ sub: updated.id, role: updated.role, phone: updated.phone, name: updated.name })
  const res = NextResponse.json({ role: updated.role }, { status: 201 })
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  })
  return res
}
