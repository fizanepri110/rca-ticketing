import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { z } from 'zod'

const Schema = z.object({
  ticketFeePercent: z.number().min(0).max(50),
  cagnotteFeePercent: z.number().min(0).max(50),
})

// ── PUT /api/admin/settings — régler les commissions ───────────────────────
export async function PUT(request: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })

  const parsed = Schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Pourcentages entre 0 et 50' }, { status: 400 })
  const ticketFeeBps = Math.round(parsed.data.ticketFeePercent * 100)
  const cagnotteFeeBps = Math.round(parsed.data.cagnotteFeePercent * 100)

  const s = await prisma.platformSettings.upsert({
    where: { id: 'default' },
    update: { ticketFeeBps, cagnotteFeeBps },
    create: { id: 'default', ticketFeeBps, cagnotteFeeBps },
  })
  console.info(`[ADMIN] ${session.name} → commissions billets ${ticketFeeBps} bps, cagnottes ${cagnotteFeeBps} bps`)
  return NextResponse.json(s)
}
