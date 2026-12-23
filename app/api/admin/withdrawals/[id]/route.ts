import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { getTotals } from '@/lib/cagnottes'
import { WithdrawalStatus } from '@prisma/client'
import { z } from 'zod'

const Schema = z.object({
  status: z.enum([WithdrawalStatus.APPROVED, WithdrawalStatus.PAID, WithdrawalStatus.REJECTED]),
  note: z.string().max(1000).optional(),
})

/** Transitions autorisées : PENDING → APPROVED/REJECTED, APPROVED → PAID/REJECTED */
const ALLOWED: Record<WithdrawalStatus, WithdrawalStatus[]> = {
  PENDING: [WithdrawalStatus.APPROVED, WithdrawalStatus.REJECTED],
  APPROVED: [WithdrawalStatus.PAID, WithdrawalStatus.REJECTED],
  PAID: [],
  REJECTED: [],
}

// ── PATCH /api/admin/withdrawals/[id] — valider / refuser / marquer payé ───
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Données invalides' }, { status: 400 })
  const { status, note } = parsed.data
  const { id } = await params

  const w = await prisma.cagnotteWithdrawal.findUnique({ where: { id } })
  if (!w) return NextResponse.json({ error: 'Retrait introuvable' }, { status: 404 })
  if (!ALLOWED[w.status].includes(status)) {
    return NextResponse.json({ error: `Impossible de passer de ${w.status} à ${status}` }, { status: 409 })
  }

  // Sécurité : à la validation, revérifier que les retraits ne dépassent pas
  // ce qui a été collecté (moins la commission)
  if (status === WithdrawalStatus.APPROVED) {
    const t = await getTotals(w.cagnotteId)
    // getTotals compte déjà ce retrait (non refusé) dans « withdrawn »
    if (t.withdrawn > t.collected - t.fee) {
      return NextResponse.json({ error: 'Les retraits dépasseraient le montant collecté (moins la commission)' }, { status: 409 })
    }
  }

  // Mise à jour conditionnelle : deux membres de l'équipe ne peuvent pas traiter en même temps
  const { count } = await prisma.cagnotteWithdrawal.updateMany({
    where: { id, status: w.status },
    data: { status, reviewedById: session.sub, reviewedAt: new Date(), adminNote: note ?? w.adminNote },
  })
  if (count === 0) return NextResponse.json({ error: 'Déjà traité par quelqu\'un d\'autre' }, { status: 409 })
  console.info(`[ADMIN] ${session.name} → retrait ${id} : ${status}`)
  return NextResponse.json({ ok: true })
}
