import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { EventStatus } from '@prisma/client'

// Rendu dynamique à chaque requête (pas de pré-rendu au build)
export const dynamic = 'force-dynamic'

async function getUpcomingEvents() {
  return prisma.event.findMany({
    where: {
      status: EventStatus.PUBLISHED,
      date: { gte: new Date() },
    },
    include: {
      organizer: { select: { name: true } },
      categories: { orderBy: { price: 'asc' } },
    },
    orderBy: { date: 'asc' },
    take: 12,
  })
}

export default async function HomePage() {
  const events = await getUpcomingEvents()

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      {/* ── Navigation ── */}
      <nav style={{
        borderBottom: '1px solid var(--border)',
        padding: '1rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        maxWidth: 1280,
        margin: '0 auto',
      }}>
        <Link href="/" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>
          🎟️ BilletRCA
        </Link>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link href="/events" style={{ color: 'var(--foreground)', textDecoration: 'none' }}>Événements</Link>
          <Link href="/auth/login" style={{
            background: 'var(--primary)',
            color: '#fff',
            padding: '0.5rem 1rem',
            borderRadius: 'var(--radius)',
            textDecoration: 'none',
            fontSize: '0.875rem',
          }}>Connexion</Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section style={{
        background: 'linear-gradient(135deg, #1d4ed8 0%, #7c3aed 100%)',
        color: '#fff',
        padding: '5rem 1rem',
        textAlign: 'center',
      }}>
        <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 800, marginBottom: '1rem' }}>
          La billetterie digitale<br />de la RCA 🇨🇫
        </h1>
        <p style={{ fontSize: '1.25rem', opacity: 0.9, maxWidth: 600, margin: '0 auto 2rem' }}>
          Achetez vos billets en toute sécurité avec Orange Money ou Moov Money.
          QR codes cryptographiques, validation instantanée.
        </p>
        <Link href="/events" style={{
          background: '#fff',
          color: 'var(--primary)',
          padding: '0.875rem 2rem',
          borderRadius: 'var(--radius)',
          textDecoration: 'none',
          fontWeight: 600,
          display: 'inline-block',
        }}>
          Voir les événements →
        </Link>
      </section>

      {/* ── Événements à venir ── */}
      <main style={{ maxWidth: 1280, margin: '0 auto', padding: '3rem 1rem' }}>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Événements à venir
        </h2>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem' }}>
          {events.length} événement{events.length !== 1 ? 's' : ''} disponible{events.length !== 1 ? 's' : ''}
        </p>

        {events.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '4rem',
            border: '2px dashed var(--border)',
            borderRadius: 'var(--radius)',
            color: 'var(--muted-foreground)',
          }}>
            <p style={{ fontSize: '3rem' }}>🎭</p>
            <p>Aucun événement disponible pour le moment.</p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '1.5rem',
          }}>
            {events.map((event) => {
              const minPrice = event.categories.reduce(
                (min, cat) => (cat.price < min ? cat.price : min),
                Infinity
              )
              return (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  style={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <article style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'calc(var(--radius) * 2)',
                    overflow: 'hidden',
                    background: 'var(--card)',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                  }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(-4px)'
                      ;(e.currentTarget as HTMLElement).style.boxShadow = '0 12px 30px rgba(0,0,0,0.12)'
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.transform = ''
                      ;(e.currentTarget as HTMLElement).style.boxShadow = ''
                    }}
                  >
                    {/* Image */}
                    {event.imageUrl ? (
                      <img src={event.imageUrl} alt={event.title} style={{ width: '100%', height: 200, objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: 200, background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '4rem' }}>
                        🎵
                      </div>
                    )}

                    <div style={{ padding: '1.25rem' }}>
                      <h3 style={{ fontWeight: 700, fontSize: '1.125rem', marginBottom: '0.5rem' }}>
                        {event.title}
                      </h3>
                      <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginBottom: '0.75rem' }}>
                        📅 {new Date(event.date).toLocaleDateString('fr-FR', {
                          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                        })}
                      </p>
                      <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                        📍 {event.location}
                      </p>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                          Par {event.organizer.name}
                        </span>
                        <span style={{
                          background: 'var(--primary)',
                          color: '#fff',
                          padding: '0.25rem 0.75rem',
                          borderRadius: 9999,
                          fontSize: '0.875rem',
                          fontWeight: 600,
                        }}>
                          {minPrice === Infinity ? 'Gratuit' : `À partir de ${minPrice.toLocaleString('fr-FR')} XAF`}
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              )
            })}
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '2rem 1rem',
        textAlign: 'center',
        color: 'var(--muted-foreground)',
        fontSize: '0.875rem',
      }}>
        <p>© {new Date().getFullYear()} BilletRCA — Plateforme de billetterie digitale pour la République Centrafricaine</p>
      </footer>
    </div>
  )
}
