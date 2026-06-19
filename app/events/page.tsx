import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { EventStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'

async function getEvents() {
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
  })
}

export default async function EventsPage() {
  const events = await getEvents()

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
          <Link href="/events" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Événements</Link>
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

      <main style={{ maxWidth: 1280, margin: '0 auto', padding: '3rem 1rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>
            Tous les événements 🎭
          </h1>
          <p style={{ color: 'var(--muted-foreground)' }}>
            {events.length} événement{events.length !== 1 ? 's' : ''} disponible{events.length !== 1 ? 's' : ''}
          </p>
        </div>

        {events.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '6rem 2rem',
            border: '2px dashed var(--border)',
            borderRadius: 'var(--radius)',
            color: 'var(--muted-foreground)',
          }}>
            <p style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎭</p>
            <p style={{ fontSize: '1.125rem', fontWeight: 500, marginBottom: '0.5rem' }}>
              Aucun événement disponible pour le moment
            </p>
            <p style={{ fontSize: '0.875rem' }}>
              Revenez bientôt ou{' '}
              <Link href="/auth/register" style={{ color: 'var(--primary)' }}>
                créez un compte organisateur
              </Link>{' '}
              pour publier le vôtre.
            </p>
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
                    {event.imageUrl ? (
                      <img src={event.imageUrl} alt={event.title} style={{ width: '100%', height: 200, objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '100%', height: 200, background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '4rem' }}>
                        🎵
                      </div>
                    )}

                    <div style={{ padding: '1.25rem' }}>
                      <h2 style={{ fontWeight: 700, fontSize: '1.125rem', marginBottom: '0.5rem' }}>
                        {event.title}
                      </h2>
                      <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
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
