/**
 * lib/payments/confirm.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Applique le résultat d'un paiement à un billet. Utilisé par le webhook des
 * opérateurs, le simulateur de test et l'expiration des réservations.
 *
 * Idempotent : appeler deux fois avec le même résultat ne change rien.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { prisma } from '@/lib/prisma'
import { PaymentStatus, Prisma, TicketStatus } from '@prisma/client'

/** Durée pendant laquelle une place reste réservée en attendant le paiement. */
export const RESERVATION_MINUTES = 15

export type ConfirmOutcome =
  | 'PAID'              // billet validé
  | 'CANCELLED'         // paiement échoué / expiré, place libérée
  | 'ALREADY_DONE'      // déjà traité, rien changé
  | 'REFUND_NEEDED'     // payé trop tard, plus de place : à rembourser
  | 'NOT_FOUND'

export async function applyPaymentResult(params: {
  ticketId: string
  success: boolean
  transactionId?: string
  webhookData?: Prisma.InputJsonValue
}): Promise<ConfirmOutcome> {
  const { ticketId, success, transactionId, webhookData } = params

  return prisma.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUnique({
      where: { id: ticketId },
      include: { payment: true },
    })
    if (!ticket) return 'NOT_FOUND'

    const paymentData = (status: PaymentStatus) => ({
      status,
      ...(transactionId ? { transactionId } : {}),
      ...(webhookData !== undefined ? { webhookData } : {}),
    })

    // ── Cas normal : le billet attend son paiement ───────────────────────
    if (ticket.status === TicketStatus.PENDING_PAYMENT) {
      // Mise à jour conditionnelle : si deux notifications arrivent en même
      // temps, une seule passe.
      const { count } = await tx.ticket.updateMany({
        where: { id: ticketId, status: TicketStatus.PENDING_PAYMENT },
        data: { status: success ? TicketStatus.PAID : TicketStatus.CANCELLED },
      })
      if (count === 0) return 'ALREADY_DONE'

      if (ticket.payment) {
        await tx.payment.update({
          where: { id: ticket.payment.id },
          data: paymentData(success ? PaymentStatus.SUCCESS : PaymentStatus.FAILED),
        })
      }
      if (!success) {
        await tx.ticketCategory.update({
          where: { id: ticket.categoryId },
          data: { availableSeats: { increment: 1 } },
        })
      }
      return success ? 'PAID' : 'CANCELLED'
    }

    // ── Paiement réussi APRÈS expiration de la réservation ───────────────
    if (
      success &&
      ticket.status === TicketStatus.CANCELLED &&
      ticket.payment?.status === PaymentStatus.FAILED
    ) {
      // On essaie de reprendre une place, si il en reste
      const { count } = await tx.ticketCategory.updateMany({
        where: { id: ticket.categoryId, availableSeats: { gt: 0 } },
        data: { availableSeats: { decrement: 1 } },
      })
      await tx.payment.update({
        where: { id: ticket.payment.id },
        data: paymentData(PaymentStatus.SUCCESS),
      })
      if (count === 1) {
        await tx.ticket.update({ where: { id: ticketId }, data: { status: TicketStatus.PAID } })
        return 'PAID'
      }
      console.error(
        `[PAIEMENT] ⚠️ Billet ${ticketId} payé après expiration et plus aucune place : ` +
        `REMBOURSEMENT NÉCESSAIRE (transaction ${transactionId ?? ticket.payment.transactionId})`
      )
      return 'REFUND_NEEDED'
    }

    return 'ALREADY_DONE'
  })
}

/**
 * Libère les places des réservations non payées depuis plus de
 * RESERVATION_MINUTES. Appelé à chaque nouvel achat : pas besoin de tâche
 * planifiée séparée.
 */
export async function releaseExpiredReservations(categoryId?: string): Promise<number> {
  const cutoff = new Date(Date.now() - RESERVATION_MINUTES * 60 * 1000)
  const expired = await prisma.ticket.findMany({
    where: {
      status: TicketStatus.PENDING_PAYMENT,
      createdAt: { lt: cutoff },
      ...(categoryId ? { categoryId } : {}),
    },
    select: { id: true },
    take: 100,
  })
  for (const t of expired) {
    await applyPaymentResult({ ticketId: t.id, success: false })
  }
  return expired.length
}

/**
 * Applique le résultat d'un paiement à un don de cagnotte. Idempotent.
 * Retourne 'PAID' | 'CANCELLED' | 'ALREADY_DONE' | 'NOT_FOUND'.
 */
export async function applyContributionResult(params: {
  contributionId: string
  success: boolean
  transactionId?: string
  webhookData?: Prisma.InputJsonValue
}): Promise<Exclude<ConfirmOutcome, 'REFUND_NEEDED'>> {
  const { contributionId, success, transactionId } = params
  const existing = await prisma.cagnotteContribution.findUnique({
    where: { id: contributionId },
    select: { status: true },
  })
  if (!existing) return 'NOT_FOUND'

  // Mise à jour conditionnelle : une seule notification peut passer
  const { count } = await prisma.cagnotteContribution.updateMany({
    where: { id: contributionId, status: PaymentStatus.PENDING },
    data: {
      status: success ? PaymentStatus.SUCCESS : PaymentStatus.FAILED,
      ...(transactionId ? { transactionId } : {}),
    },
  })
  if (count === 0) return 'ALREADY_DONE'
  return success ? 'PAID' : 'CANCELLED'
}
