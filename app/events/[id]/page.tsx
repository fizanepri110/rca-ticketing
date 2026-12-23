import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { EventStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params
  const event = await prisma.event.findUnique({ where: { id }, select: { title: true, description: true } })
  if (!event) return { title: 'Événement introuvable' }
  return { title: event.title, description: event.description.slice(0, 160) }
}

export default async function EventDetailPage({ params }: Props) {
  const { id } = await params

  const event = await prisma.event.findUnique({
    where: { id, status: EventStatus.PUBLISHED },
    include: {
      organizer: { select: { name: true, phone: true } },
      categories: { orderBy: { sortOrder: 'asc' } },
    },
  })

  if (!event) notFound()

  const cagnottes = await prisma.cagnotte.findMany({
    where: { eventId: event.id, status: 'ACTIVE', OR: [{ endDate: null }, { endDate: { gt: new Date() } }] },
    select: { reference: true, title: true },
  })

  const totalAvailable = event.categories.reduce((sum, c) => sum + c.availableSeats, 0)

  const d = new Date(event.date)
  const tz = { timeZone: 'Africa/Bangui' } as const

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />

      <main className="container-app" style={{ padding: '2rem 1rem 0' }}>
        <Link href="/events" className="mono" style={{ fontSize: '0.85rem', fontWeight: 700 }}>← Tout le programme</Link>

        {/* L'affiche de l'événement */}
        <section className="tape" style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', border: '2px solid var(--ink)', background: 'var(--rca-blue)', color: '#fff' }}>
          <div style={{ minHeight: 300, position: 'relative', borderRight: '2px solid var(--ink)', background: 'var(--ink)' }}>
            {event.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.imageUrl} alt={event.title} style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0 }} />
            ) : (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--rca-yellow)', color: 'var(--ink)', backgroundImage: 'radial-gradient(rgba(29,26,22,.18) 1.5px, transparent 1.5px)', backgroundSize: '12px 12px' }}>
                <span className="poster-title" style={{ fontSize: '6rem' }}>★</span>
              </div>
            )}
          </div>
          <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <p className="poster-kicker" style={{ color: 'var(--rca-yellow)' }}>{event.organizer.name} présente</p>
            <h1 className="poster-title" style={{ fontSize: 'clamp(2.6rem, 6vw, 4.2rem)' }}>{event.title}</h1>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '0.5rem' }}>
              <div style={{ background: 'var(--rca-yellow)', color: 'var(--ink)', padding: '0.4rem 0.9rem', border: '2px solid var(--ink)' }}>
                <span className="poster-title" style={{ fontSize: '1.6rem' }}>
                  {d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...tz })}
                </span>
              </div>
              <span className="poster-title" style={{ fontSize: '1.6rem' }}>
                {d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...tz })}
                {event.endDate && ` → ${new Date(event.endDate).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...tz })}`}
              </span>
            </div>
            <p style={{ fontSize: '1.1rem' }}>📍 {event.location}</p>
          </div>
        </section>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '2rem', alignItems: 'start', marginTop: '2.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.8rem', marginBottom: '0.75rem', borderBottom: '3px solid var(--ink)', paddingBottom: '0.3rem' }}>Le programme</h2>
            <p style={{ lineHeight: 1.75, whiteSpace: 'pre-wrap', fontSize: '1.02rem' }}>{event.description}</p>
            {cagnottes.map((c) => (
              <Link key={c.reference} href={`/cagnottes/${c.reference}`} className="sheet" style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginTop: '1.5rem', textDecoration: 'none', background: 'var(--rca-green)', color: '#fff' }}>
                <span className="stamp" style={{ color: 'var(--rca-yellow)' }}>Cagnotte</span>
                <span><strong>Soutenez aussi cet événement</strong><br />{c.title} →</span>
              </Link>
            ))}
          </div>

          {/* Le guichet */}
          <aside style={{ position: 'sticky', top: '1rem' }}>
            <h2 style={{ fontSize: '1.8rem', marginBottom: '0.75rem', borderBottom: '3px solid var(--ink)', paddingBottom: '0.3rem' }}>Au guichet</h2>
            {totalAvailable === 0 && (
              <p className="stamp" style={{ color: 'var(--rca-red)', fontSize: '1.2rem', margin: '0.5rem 0 1rem' }}>Complet</p>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {event.categories.map((cat) => {
                const open = cat.availableSeats > 0
                return (
                  <div key={cat.id} className="ticket" style={{ opacity: open ? 1 : 0.55, borderLeft: `10px solid ${cat.color ?? 'var(--rca-blue)'}` }}>
                    <div style={{ flex: 1, padding: '0.9rem 1rem', minWidth: 0 }}>
                      <p className="poster-title" style={{ fontSize: '1.4rem' }}>{cat.name}</p>
                      {cat.description && <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)' }}>{cat.description}</p>}
                      <p className="mono" style={{ fontSize: '0.75rem', marginTop: '0.35rem' }}>
                        {open ? `${cat.availableSeats} place${cat.availableSeats > 1 ? 's' : ''} restante${cat.availableSeats > 1 ? 's' : ''}` : 'Complet'}
                      </p>
                    </div>
                    <div className="ticket-stub" style={{ flexBasis: 130 }}>
                      <span className="poster-title" style={{ fontSize: '1.5rem' }}>{cat.price.toLocaleString('fr-FR')}</span>
                      <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700 }}>F CFA</span>
                      {open && (
                        <Link href={`/events/${event.id}/checkout?category=${cat.id}`} className="btn btn-red" style={{ padding: '0.3rem 0.8rem', fontSize: '0.9rem', boxShadow: '2px 2px 0 var(--ink)', marginTop: '0.3rem' }}>
                          Acheter
                        </Link>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="mono" style={{ fontSize: '0.75rem', marginTop: '1rem', color: 'var(--muted-foreground)' }}>Paiement Orange Money ou Moov Money. Place gardée 15 min pendant le paiement.</p>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
