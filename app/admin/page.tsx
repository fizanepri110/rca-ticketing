import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { PaymentStatus } from '@prisma/client'
import { formatXAF } from '@/lib/cagnottes'
import { getSettings, bpsToPercent, feeOf } from '@/lib/platform'

export const dynamic = 'force-dynamic'

export default async function AdminHome() {
  const [apps, withdrawalsPending, withdrawalsToPay, activeCagnottes, donations, tickets, settings] = await Promise.all([
    prisma.organizerApplication.count({ where: { status: 'PENDING' } }),
    prisma.cagnotteWithdrawal.count({ where: { status: 'PENDING' } }),
    prisma.cagnotteWithdrawal.aggregate({ where: { status: 'APPROVED' }, _sum: { amount: true }, _count: true }),
    prisma.cagnotte.count({ where: { status: 'ACTIVE' } }),
    prisma.cagnotteContribution.aggregate({ where: { status: PaymentStatus.SUCCESS }, _sum: { amount: true }, _count: true }),
    prisma.payment.aggregate({ where: { status: PaymentStatus.SUCCESS }, _sum: { amount: true }, _count: true }),
    getSettings(),
  ])
  const donated = donations._sum.amount ?? 0
  const sold = tickets._sum.amount ?? 0

  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.25rem' }
  const todo = [
    { n: apps, label: 'demande(s) organisateur à examiner', href: '/admin/organisateurs' },
    { n: withdrawalsPending, label: 'retrait(s) à valider', href: '/admin/retraits' },
    { n: withdrawalsToPay._count, label: `retrait(s) validé(s) à verser (${formatXAF(withdrawalsToPay._sum.amount ?? 0)})`, href: '/admin/retraits' },
  ]

  return (
    <>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '1.5rem' }}>Vue d&apos;ensemble</h1>
      <div style={{ ...card, marginBottom: '1.5rem' }}>
        <h2 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>À faire</h2>
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {todo.map((t) => (
            <li key={t.href + t.label}>
              <Link href={t.href} style={{ color: t.n > 0 ? '#b45309' : 'var(--muted-foreground)', textDecoration: 'none', fontWeight: t.n > 0 ? 700 : 400 }}>
                {t.n > 0 ? '🔔' : '✓'} {t.n} {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div style={card}><p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>Billets vendus</p><p style={{ fontSize: '1.3rem', fontWeight: 800 }}>{formatXAF(sold)}</p><p style={{ fontSize: '0.8rem' }}>{tickets._count} paiement(s)</p></div>
        <div style={card}><p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>Dons reçus</p><p style={{ fontSize: '1.3rem', fontWeight: 800 }}>{formatXAF(donated)}</p><p style={{ fontSize: '0.8rem' }}>{donations._count} don(s) · {activeCagnottes} cagnotte(s) en cours</p></div>
        <div style={card}>
          <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>Commissions estimées (taux actuels)</p>
          <p style={{ fontSize: '1.3rem', fontWeight: 800 }}>{formatXAF(feeOf(sold, settings.ticketFeeBps) + feeOf(donated, settings.cagnotteFeeBps))}</p>
          <p style={{ fontSize: '0.8rem' }}>Billets {bpsToPercent(settings.ticketFeeBps)} · Dons {bpsToPercent(settings.cagnotteFeeBps)}</p>
        </div>
      </div>
    </>
  )
}
