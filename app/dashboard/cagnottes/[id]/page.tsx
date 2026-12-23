import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { PaymentStatus } from '@prisma/client'
import ProgressBar from '@/components/ProgressBar'
import CagnotteForm from '../CagnotteForm'
import CagnotteActions from './CagnotteActions'
import WithdrawalForm from './WithdrawalForm'
import { formatXAF, getTotals } from '@/lib/cagnottes'
import { getSettings, bpsToPercent } from '@/lib/platform'
import { CAGNOTTE_STATUS, WITHDRAWAL_STATUS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function CagnotteDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = (await getSession())!
  const c = await prisma.cagnotte.findUnique({
    where: { id },
    include: { withdrawals: { orderBy: { createdAt: 'desc' } } },
  })
  if (!c || c.organizerId !== session.sub) notFound()

  const [totals, settings, contributions, events] = await Promise.all([
    getTotals(c.id),
    getSettings(),
    prisma.cagnotteContribution.findMany({
      where: { cagnotteId: c.id, status: PaymentStatus.SUCCESS },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.event.findMany({ where: { organizerId: session.sub, status: { in: ['DRAFT', 'PUBLISHED'] } }, select: { id: true, title: true } }),
  ])
  const st = CAGNOTTE_STATUS[c.status]
  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', marginBottom: '1.5rem' }
  const editable = c.status === 'DRAFT' || c.status === 'ACTIVE'

  return (
    <div style={{ padding: '2rem', maxWidth: 900 }}>
      <Link href="/dashboard/cagnottes" style={{ color: 'var(--muted-foreground)', fontSize: '0.85rem' }}>← Mes cagnottes</Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', margin: '0.75rem 0 1.5rem' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{c.title}</h1>
        <span style={{ fontSize: '0.8rem', padding: '0.25rem 0.7rem', borderRadius: 999, background: st.bg, color: st.color }}>{st.label}</span>
      </div>

      <section style={card}>
        <ProgressBar collected={totals.collected} goal={c.goalAmount} height={12} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
          <Stat label="Collecté" value={formatXAF(totals.collected)} />
          <Stat label={`Commission BilletRCA (${bpsToPercent(settings.cagnotteFeeBps)})`} value={formatXAF(totals.fee)} />
          <Stat label="Déjà retiré / demandé" value={formatXAF(totals.withdrawn)} />
          <Stat label="Disponible" value={formatXAF(totals.available)} strong />
        </div>
        <p style={{ fontSize: '0.85rem', marginTop: '1rem', color: 'var(--muted-foreground)' }}>
          Lien à partager : <Link href={`/cagnottes/${c.reference}`} style={{ color: 'var(--primary)' }}>/cagnottes/{c.reference}</Link> · Référence pour les dons : <strong>{c.reference}</strong>
        </p>
      </section>

      <CagnotteActions cagnotteId={c.id} status={c.status} />

      {c.status !== 'SUSPENDED' && (
        <section style={card}>
          <h2 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>💸 Demander un retrait</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', marginBottom: '1rem' }}>
            Expliquez à quoi servira l&apos;argent. L&apos;équipe BilletRCA vérifie la demande puis vous verse le montant. La justification est affichée publiquement sur la page de la cagnotte.
          </p>
          {totals.available >= 1000 ? <WithdrawalForm cagnotteId={c.id} max={totals.available} /> : <p style={{ fontSize: '0.9rem' }}>Pas encore assez de fonds disponibles (minimum 1 000 F CFA).</p>}
        </section>
      )}

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>Historique des retraits</h2>
        {c.withdrawals.length === 0 ? <p style={{ fontSize: '0.9rem', color: 'var(--muted-foreground)' }}>Aucun retrait.</p> : (
          <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
            <thead><tr style={{ textAlign: 'left' }}><th>Date</th><th>Montant</th><th>Justification</th><th>Statut</th></tr></thead>
            <tbody>
              {c.withdrawals.map((w) => {
                const ws = WITHDRAWAL_STATUS[w.status]
                return (
                  <tr key={w.id} style={{ borderTop: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.5rem 0' }}>{w.createdAt.toLocaleDateString('fr-FR')}</td>
                    <td>{formatXAF(w.amount)}</td>
                    <td>{w.justification}{w.adminNote && <><br /><em style={{ color: 'var(--muted-foreground)' }}>Équipe : {w.adminNote}</em></>}</td>
                    <td><span style={{ padding: '0.15rem 0.5rem', borderRadius: 999, background: ws.bg, color: ws.color, whiteSpace: 'nowrap' }}>{ws.label}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>Dons reçus ({totals.donors})</h2>
        {contributions.length === 0 ? <p style={{ fontSize: '0.9rem', color: 'var(--muted-foreground)' }}>Aucun don pour l&apos;instant.</p> : (
          <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
            <thead><tr style={{ textAlign: 'left' }}><th>Date</th><th>Nom</th><th>Téléphone</th><th>Montant</th></tr></thead>
            <tbody>
              {contributions.map((d) => (
                <tr key={d.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.5rem 0' }}>{d.createdAt.toLocaleDateString('fr-FR')}</td>
                  <td>{d.contributorName}{!d.isPublic && ' (anonyme)'}</td>
                  <td>{d.contributorPhone}</td>
                  <td>{formatXAF(d.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {editable && (
        <section style={card}>
          <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>✏️ Modifier</h2>
          <CagnotteForm
            mode="edit" cagnotteId={c.id} events={events}
            initial={{
              title: c.title, description: c.description ?? '', goalAmount: String(c.goalAmount ?? ''),
              endDate: c.endDate ? c.endDate.toISOString().slice(0, 10) : '', imageUrl: c.imageUrl ?? '', eventId: c.eventId ?? '',
            }}
          />
        </section>
      )}
    </div>
  )
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{label}</p>
      <p style={{ fontWeight: strong ? 800 : 600, fontSize: strong ? '1.2rem' : '1rem', color: strong ? '#16a34a' : undefined }}>{value}</p>
    </div>
  )
}
