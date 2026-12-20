import { prisma } from '@/lib/prisma'
import type { JWTPayload } from '@/types'

/**
 * Indique si l'utilisateur connecté peut contrôler les billets d'un
 * organisateur donné.
 *  - ORGANIZER  : uniquement ses propres événements
 *  - CONTROLLER : uniquement ceux de l'organisateur qui l'a ajouté (table
 *                 controllers) — le retirer de la table révoque l'accès
 *                 immédiatement, même si sa session est encore ouverte.
 */
export async function canScanEvent(session: JWTPayload, organizerId: string): Promise<boolean> {
  if (session.role === 'ORGANIZER') return session.sub === organizerId
  if (session.role === 'CONTROLLER') {
    const link = await prisma.controller.findUnique({
      where: { userId_organizerId: { userId: session.sub, organizerId } },
      select: { id: true },
    })
    return link !== null
  }
  return false
}
