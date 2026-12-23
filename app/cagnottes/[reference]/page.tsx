import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { CagnotteStatus, PaymentStatus, WithdrawalStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import ProgressBar from '@/components/ProgressBar'
import DonateForm from './DonateForm'
import { daysLeft, formatXAF, getTotals, isOpenForDonations, REFERENCE_RE } from '@/lib/cagnottes'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ reference: string }> }

async function load(reference: string) {
  const ref = decodeURIComponent(reference).toUpperCase()
  if (!REFERENCE_RE.test(ref)) return null
  const c = await prisma.cagnotte.findUnique({
    where: { reference: ref },
    include: {
      organizer: { select: { name: true } },
      event: { select: { id: true, title: true, status: true } },
    },
  })
  // Les brouillons et cagnottes suspendues ne sont pas publiques
  if (!c || c.status === CagnotteStatus.DRAFT || c.status === CagnotteStatus.SUSPENDED) return null
  return c
}

export async function generateMetadata({ params }: Props) {
  const { reference } = await params
  const c = await load(reference)
  if (!c) return { title: 'Cagnotte introuvable' }
  return { title: `${c.title} – Cagnotte BilletRCA`, description: (c.description ?? '').slice(0, 160) }
}

export default async function CagnottePage({ params }: Props) {
  const { reference } = await params
  const c = await load(reference)
  if (!c) notFound()

  const [totals, donors, withdrawals] = await Promise.all([
    getTotals(c.id),
    prisma.cagnotteContribution.findMany({
      where: { cagnotteId: c.id, status: PaymentStatus.SUCCESS },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, contributorName: true, isPublic: true, amount: true, message: true, createdAt: true },
    }),
    prisma.cagnotteWithdrawal.findMany({
      where: { cagnotteId: c.id, status: { in: [WithdrawalStatus.APPROVED, WithdrawalStatus.PAID] } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, amount: true, justification: true, status: true, createdAt: true },
    }),
  ])

  const open = isOpenForDonations(c)
  const days = daysLeft(c.endDate)
  const pct = c.goalAmount ? Math.min(100, Math.round((totals.collected / c.goalAmount) * 100)) : null
  const card = { border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', background: 'var(--card)', padding: '1.5rem' } as const

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      <SiteNav />
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1rem', display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        {/* Colonne principale */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', gridColumn: 'span 1' }}>
          {c.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.imageUrl} alt="" style={{ width: '100%', maxHeight: 380, objectFit: 'cover', borderRadius: 'calc(var(--radius) * 2)' }} />
          ) : (
            <div style={{ height: 220, borderRadius: 'calc(var(--radius) * 2)', background: 'linear-gradient(135deg, #16a34a 0%, #1d4ed8 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '4rem' }}>🤝</div>
          )}
          <div>
            <h1 style={{ fontSize: '1.9rem', fontWeight: 800, lineHeight: 1.2 }}>{c.title}</h1>
            <p style={{ color: 'var(--muted-foreground)', marginTop: '0.4rem', fontSize: '0.9rem' }}>
              Organisée par <strong>{c.organizer.name}</strong> · Référence <code>{c.reference}</code>
            </p>
            {c.event && c.event.status === 'PUBLISHED' && (
              <p style={{ marginTop: '0.6rem' }}>
                <Link href={`/events/${c.event.id}`} style={{ color: 'var(--primary)' }}>🎭 Liée à l&apos;événement : {c.event.title}</Link>
              </p>
            )}
          </div>
          <div style={{ ...card, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{c.description}</div>

          <div style={card}>
            <h2 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>💸 Utilisation des fonds</h2>
            {withdrawals.length === 0 ? (
              <p style={{ color: 'var(--muted-foreground)', fontSize: '0.9rem' }}>Aucun retrait pour l&apos;instant. Chaque retrait est justifié et validé par l&apos;équipe BilletRCA.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {withdrawals.map((w) => (
                  <li key={w.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
                    <strong>{formatXAF(w.amount)}</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}> · {w.createdAt.toLocaleDateString('fr-FR')} · {w.status === 'PAID' ? 'versé' : 'validé'}</span>
                    <p style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>{w.justification}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Colonne dons */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'sticky', top: '1rem' }}>
          <div style={card}>
            <p style={{ fontSize: '1.6rem', fontWeight: 800 }}>{formatXAF(totals.collected)}</p>
            <p style={{ color: 'var(--muted-foreground)', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              {c.goalAmount ? <>collectés sur un objectif de {formatXAF(c.goalAmount)}</> : 'collectés'}
            </p>
            <ProgressBar collected={totals.collected} goal={c.goalAmount} height={12} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.75rem', fontSize: '0.85rem' }}>
              <span>{pct !== null ? `${pct} %` : ''}</span>
              <span>{totals.donors} don{totals.donors > 1 ? 's' : ''}</span>
              <span>{!open ? 'Terminée' : days !== null ? `${days} j restant${days > 1 ? 's' : ''}` : ''}</span>
            </div>
            <div style={{ marginTop: '1.25rem' }}>
              {open ? (
                <DonateForm cagnotteId={c.id} />
              ) : (
                <p style={{ padding: '1rem', background: 'var(--muted)', borderRadius: 'var(--radius)', textAlign: 'center' }}>
                  Cette cagnotte est terminée. Merci à tous les donateurs !
                </p>
              )}
            </div>
          </div>

          <div style={card}>
            <h2 style={{ fontWeight: 700, marginBottom: '0.75rem' }}>❤️ Derniers dons</h2>
            {donors.length === 0 ? (
              <p style={{ color: 'var(--muted-foreground)', fontSize: '0.9rem' }}>Soyez le premier à donner !</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {donors.map((d) => (
                  <li key={d.id} style={{ fontSize: '0.9rem' }}>
                    <strong>{d.isPublic ? d.contributorName : 'Anonyme'}</strong> · {formatXAF(d.amount)}
                    {d.message && <p style={{ color: 'var(--muted-foreground)', fontStyle: 'italic', fontSize: '0.85rem' }}>« {d.message} »</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}
