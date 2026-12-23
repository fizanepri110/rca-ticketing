import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { CagnotteStatus, PaymentStatus, WithdrawalStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import Thermometer from '@/components/Thermometer'
import DonateForm from './DonateForm'
import { availableMethods } from '@/lib/payments/config'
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
  const heading: React.CSSProperties = { fontSize: '1.7rem', borderBottom: '3px solid var(--ink)', paddingBottom: '0.3rem', marginBottom: '1rem' }

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main className="container-app" style={{ padding: '2rem 1rem 0' }}>
        <Link href="/cagnottes" className="mono" style={{ fontSize: '0.85rem', fontWeight: 700 }}>← Toutes les cagnottes</Link>

        <div style={{ display: 'grid', gap: '2.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start', marginTop: '1.5rem' }}>
          {/* L'avis de collecte */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div className="tape" style={{ border: '2px solid var(--ink)', background: 'var(--paper-light)', transform: 'rotate(-0.4deg)' }}>
              <div style={{ position: 'relative', height: 260, borderBottom: '2px solid var(--ink)', background: 'var(--rca-green)', overflow: 'hidden' }}>
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--rca-yellow)', backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 18px, rgba(0,0,0,.08) 18px 36px)' }}>
                    <span className="poster-title" style={{ fontSize: '3.4rem', textAlign: 'center' }}>Avis de<br />collecte</span>
                  </div>
                )}
                {!open && <span className="stamp" style={{ position: 'absolute', top: '40%', left: '50%', transform: 'translate(-50%, -50%) rotate(-12deg)', fontSize: '1.6rem', color: 'var(--rca-red)', background: 'var(--paper-light)' }}>Terminée</span>}
              </div>
              <div style={{ padding: '1.5rem' }}>
                <p className="poster-kicker" style={{ color: 'var(--rca-green)' }}>Réf. {c.reference}</p>
                <h1 className="poster-title" style={{ fontSize: 'clamp(2.2rem, 5vw, 3.4rem)', margin: '0.4rem 0' }}>{c.title}</h1>
                <p className="mono" style={{ fontSize: '0.85rem' }}>Organisée par <strong>{c.organizer.name}</strong></p>
                {c.event && c.event.status === 'PUBLISHED' && (
                  <Link href={`/events/${c.event.id}`} className="mono" style={{ display: 'inline-block', marginTop: '0.6rem', fontWeight: 700, color: 'var(--rca-blue)' }}>
                    ★ Liée à l&apos;événement : {c.event.title} →
                  </Link>
                )}
                <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.75, marginTop: '1.25rem', fontSize: '1.02rem' }}>{c.description}</p>
              </div>
            </div>

            <div>
              <h2 style={heading}>Où va l&apos;argent</h2>
              {withdrawals.length === 0 ? (
                <p style={{ fontSize: '0.95rem' }}>Aucun retrait pour l&apos;instant. Chaque retrait sera justifié ici, après vérification par l&apos;équipe BilletRCA.</p>
              ) : (
                <div className="sheet ruled" style={{ padding: '0.5rem 1.25rem' }}>
                  {withdrawals.map((w) => (
                    <div key={w.id} style={{ display: 'flex', gap: '1rem', padding: '0.8rem 0', borderBottom: '1px dashed var(--border)', alignItems: 'flex-start' }}>
                      <span className="mono" style={{ fontSize: '0.8rem', minWidth: 80 }}>{w.createdAt.toLocaleDateString('fr-FR')}</span>
                      <span style={{ flex: 1, fontSize: '0.95rem' }}>{w.justification}</span>
                      <span style={{ textAlign: 'right' }}>
                        <strong className="poster-title" style={{ fontSize: '1.2rem', display: 'block' }}>−{w.amount.toLocaleString('fr-FR')}</strong>
                        <span className="stamp" style={{ fontSize: '0.6rem', color: w.status === 'PAID' ? 'var(--rca-green)' : 'var(--rca-blue)' }}>{w.status === 'PAID' ? 'Versé' : 'Validé'}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Le tronc */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: '2rem', position: 'sticky', top: '1rem' }}>
            <div className="sheet" style={{ boxShadow: '6px 6px 0 var(--ink)' }}>
              <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                <Thermometer collected={totals.collected} goal={c.goalAmount} />
                <div style={{ flex: 1 }}>
                  <p className="poster-kicker">Déjà collecté</p>
                  <p className="poster-title" style={{ fontSize: '2.8rem', color: 'var(--rca-red)' }}>{totals.collected.toLocaleString('fr-FR')}</p>
                  <p className="mono" style={{ fontWeight: 700 }}>F CFA</p>
                  {c.goalAmount && <p style={{ marginTop: '0.6rem', fontSize: '0.95rem' }}>sur <strong>{formatXAF(c.goalAmount)}</strong>{pct !== null ? ` · ${pct} %` : ''}</p>}
                  <p className="mono" style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>
                    {totals.donors} don{totals.donors > 1 ? 's' : ''}
                    {open && days !== null ? ` · encore ${days} jour${days > 1 ? 's' : ''}` : ''}
                  </p>
                </div>
              </div>
              <div style={{ borderTop: '2px dashed var(--ink)', marginTop: '1.25rem', paddingTop: '1.25rem' }}>
                {open ? <DonateForm cagnotteId={c.id} methods={availableMethods()} /> : <p style={{ textAlign: 'center' }}>Cette cagnotte est terminée. Merci à tous les donateurs !</p>}
              </div>
            </div>

            <div>
              <h2 style={heading}>Le livre des dons</h2>
              {donors.length === 0 ? (
                <p style={{ fontSize: '0.95rem' }}>Personne n&apos;a encore donné. Soyez le premier !</p>
              ) : (
                <ul className="sheet ruled" style={{ listStyle: 'none', padding: '0.5rem 1.25rem' }}>
                  {donors.map((d) => (
                    <li key={d.id} style={{ padding: '0.55rem 0', borderBottom: '1px dashed var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                        <strong>{d.isPublic ? d.contributorName : 'Anonyme'}</strong>
                        <span className="mono" style={{ fontWeight: 700 }}>{d.amount.toLocaleString('fr-FR')} F</span>
                      </div>
                      {d.message && <p style={{ fontStyle: 'italic', fontSize: '0.9rem', color: 'var(--muted-foreground)' }}>« {d.message} »</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
