import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

/**
 * GET /api/contributions/[id] — état d'un don (page « Merci »).
 * L'identifiant est impossible à deviner ; on ne renvoie aucune donnée
 * personnelle (pas de numéro de téléphone).
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const c = await prisma.cagnotteContribution.findUnique({
    where: { id },
    include: { cagnotte: { select: { title: true, reference: true } } },
  })
  if (!c) return NextResponse.json({ error: 'Don introuvable' }, { status: 404 })
  return NextResponse.json({
    status: c.status,
    amount: c.amount,
    name: c.contributorName,
    cagnotte: c.cagnotte,
  })
}
