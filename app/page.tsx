import Link from 'next/link'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import EventTicket from '@/components/EventTicket'
import CagnotteCard from '@/components/CagnotteCard'
import { prisma } from '@/lib/prisma'
import { EventStatus, CagnotteStatus } from '@prisma/client'
import { daysLeft, getCollectedMap } from '@/lib/cagnottes'

// Rendu dynamique à chaque requête (pas de pré-rendu au build)
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [events, cagnottes] = await Promise.all([
    prisma.event.findMany({
      where: { status: EventStatus.PUBLISHED, date: { gte: new Date() } },
      include: { organizer: { select: { name: true } }, categories: { orderBy: { price: 'asc' } } },
      orderBy: { date: 'asc' },
      take: 6,
    }),
    prisma.cagnotte.findMany({
      where: { status: CagnotteStatus.ACTIVE, OR: [{ endDate: null }, { endDate: { gt: new Date() } }] },
      include: { organizer: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 3,
    }),
  ])
  const totals = await getCollectedMap(cagnottes.map((c) => c.id))
  const tilts = [-1.2, 0.8, -0.5]

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />

      {/* ── Le mur d'affiches ── */}
      <section className="container-app" style={{ padding: '2.5rem 1rem 1rem', display: 'grid', gap: '1.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div className="tape torn-bottom" style={{ background: 'var(--rca-red)', color: '#fff', padding: '2.25rem 2rem 2.75rem', border: '2px solid var(--ink)', transform: 'rotate(-0.8deg)' }}>
          <p className="poster-kicker" style={{ color: 'var(--rca-yellow)' }}>Concerts · Matchs · Spectacles</p>
          <h1 className="poster-title" style={{ fontSize: 'clamp(3rem, 7vw, 5.2rem)', margin: '0.6rem 0 1rem' }}>
            Ton billet<br />dans<br /><span style={{ color: 'var(--rca-yellow)' }}>ta poche.</span>
          </h1>
          <p style={{ fontSize: '1.05rem', maxWidth: 420, marginBottom: '1.5rem' }}>
            Tu paies avec Orange Money ou Moov Money, tu reçois un QR code, tu le montres à l&apos;entrée. C&apos;est tout.
          </p>
          <Link href="/events" className="btn">Voir l&apos;affiche →</Link>
        </div>

        <div className="tape torn-bottom" style={{ background: 'var(--rca-yellow)', padding: '2.25rem 2rem 2.75rem', border: '2px solid var(--ink)', transform: 'rotate(0.9deg)' }}>
          <p className="poster-kicker" style={{ color: 'var(--rca-blue)' }}>Associations · Artistes · Quartiers</p>
          <h2 className="poster-title" style={{ fontSize: 'clamp(3rem, 7vw, 5.2rem)', margin: '0.6rem 0 1rem' }}>
            On se<br />met<br /><span style={{ color: 'var(--rca-green)' }}>ensemble.</span>
          </h2>
          <p style={{ fontSize: '1.05rem', maxWidth: 420, marginBottom: '1.5rem' }}>
            Des cagnottes pour une école, un album, un tournoi, une fête. Chaque franc retiré est justifié et affiché.
          </p>
          <Link href="/cagnottes" className="btn btn-green">Donner un coup de main →</Link>
        </div>
      </section>

      {/* ── À l'affiche ── */}
      <main className="container-app" style={{ padding: '3rem 1rem 0' }}>
        <SectionTitle kicker={`${events.length} date${events.length > 1 ? 's' : ''} à venir`} title="À l'affiche" href="/events" more="Tout le programme" />
        {events.length === 0 ? (
          <EmptyWall text="Le mur est encore vide. Les prochaines dates arrivent bientôt." />
        ) : (
          <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 460px), 1fr))' }}>
            {events.map((e) => (
              <EventTicket key={e.id} id={e.id} title={e.title} date={e.date} location={e.location} organizer={e.organizer.name}
                imageUrl={e.imageUrl} minPrice={e.categories.length ? e.categories[0].price : null} />
            ))}
          </div>
        )}

        {/* ── Cagnottes ── */}
        <div style={{ marginTop: '4rem' }}>
          <SectionTitle kicker="Solidarité" title="Cagnottes en cours" href="/cagnottes" more="Toutes les cagnottes" />
          {cagnottes.length === 0 ? (
            <EmptyWall text="Aucune cagnotte pour le moment." />
          ) : (
            <div style={{ display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
              {cagnottes.map((c, i) => {
                const t = totals.get(c.id) ?? { collected: 0, donors: 0 }
                return <CagnotteCard key={c.id} reference={c.reference} title={c.title} organizer={c.organizer.name} imageUrl={c.imageUrl}
                  goal={c.goalAmount} collected={t.collected} donors={t.donors} daysLeft={daysLeft(c.endDate)} tilt={tilts[i % 3]} />
              })}
            </div>
          )}
        </div>

        {/* ── Comment ça marche ── */}
        <section className="sheet ruled" style={{ marginTop: '4rem', padding: '2rem' }}>
          <h2 style={{ fontSize: '2.2rem', marginBottom: '1.25rem' }}>Comment ça marche</h2>
          <ol style={{ listStyle: 'none', display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {[
              ['01', 'Tu choisis', 'Un concert, un match, une pièce de théâtre. Tu choisis ta place : normale, VIP…'],
              ['02', 'Tu paies', 'Avec Orange Money ou Moov Money, depuis ton téléphone. Pas besoin de carte bancaire.'],
              ['03', 'Tu entres', 'Ton billet arrive avec un QR code. Le contrôleur le scanne à la porte, une seule fois.'],
            ].map(([n, t, d]) => (
              <li key={n} style={{ display: 'flex', gap: '0.9rem' }}>
                <span className="poster-title" style={{ fontSize: '3rem', color: 'var(--rca-red)' }}>{n}</span>
                <span><strong style={{ display: 'block', fontSize: '1.1rem', marginBottom: '0.2rem' }}>{t}</strong><span style={{ fontSize: '0.95rem' }}>{d}</span></span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}

function SectionTitle({ kicker, title, href, more }: { kicker: string; title: string; href: string; more: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', borderBottom: '3px solid var(--ink)', paddingBottom: '0.6rem', marginBottom: '1.5rem' }}>
      <div>
        <p className="poster-kicker" style={{ color: 'var(--rca-red)' }}>{kicker}</p>
        <h2 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.2rem)' }}>{title}</h2>
      </div>
      <Link href={href} className="mono" style={{ fontWeight: 700, fontSize: '0.85rem' }}>{more} →</Link>
    </div>
  )
}

function EmptyWall({ text }: { text: string }) {
  return (
    <div style={{ padding: '3rem 1.5rem', textAlign: 'center', border: '2px dashed var(--ink)', background: 'repeating-linear-gradient(90deg, transparent 0 60px, rgba(29,26,22,.04) 60px 62px)' }}>
      <span className="stamp" style={{ color: 'var(--rca-blue)', fontSize: '0.9rem' }}>Affichage libre</span>
      <p style={{ marginTop: '1rem' }}>{text}</p>
    </div>
  )
}
