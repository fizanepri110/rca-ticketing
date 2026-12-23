import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { EventStatus } from '@prisma/client'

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

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      {/* Nav */}
      <nav style={{ borderBottom: '1px solid var(--border)', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>🎟️ BilletRCA</Link>
        <Link href="/events" style={{ color: 'var(--muted-foreground)', textDecoration: 'none', fontSize: '0.875rem' }}>← Retour aux événements</Link>
      </nav>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: '2rem 1rem' }}>
        {/* Image */}
        {event.imageUrl ? (
          <img src={event.imageUrl} alt={event.title} style={{ width: '100%', height: 350, objectFit: 'cover', borderRadius: 'calc(var(--radius) * 2)', marginBottom: '2rem' }} />
        ) : (
          <div style={{ width: '100%', height: 350, background: 'linear-gradient(135deg, #667eea, #764ba2)', borderRadius: 'calc(var(--radius) * 2)', marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '5rem' }}>🎭</div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem', alignItems: 'start' }}>
          {/* Infos */}
          <div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '1rem' }}>{event.title}</h1>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <p style={{ color: 'var(--muted-foreground)' }}>
                📅 {new Date(event.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                {event.endDate && ` → ${new Date(event.endDate).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
              </p>
              <p style={{ color: 'var(--muted-foreground)' }}>📍 {event.location}</p>
              <p style={{ color: 'var(--muted-foreground)' }}>👤 Organisé par {event.organizer.name}</p>
            </div>
            <h2 style={{ fontWeight: 600, marginBottom: '0.75rem' }}>Description</h2>
            <p style={{ lineHeight: 1.7, color: 'var(--foreground)', whiteSpace: 'pre-wrap' }}>{event.description}</p>
            {cagnottes.map((c) => (
              <Link key={c.reference} href={`/cagnottes/${c.reference}`} style={{ display: 'block', marginTop: '1rem', padding: '0.9rem 1rem', borderRadius: 'var(--radius)', background: '#dcfce7', color: '#166534', textDecoration: 'none', fontWeight: 600 }}>
                🤝 Soutenez aussi cet événement : {c.title} →
              </Link>
            ))}
          </div>

          {/* Billets */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', background: 'var(--card)', position: 'sticky', top: '1rem' }}>
            <h2 style={{ fontWeight: 700, fontSize: '1.25rem', marginBottom: '1rem' }}>Choisir votre billet</h2>
            {totalAvailable === 0 && (
              <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: 'var(--radius)', marginBottom: '1rem', fontSize: '0.875rem', textAlign: 'center' }}>
                ⚠️ Événement complet
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {event.categories.map((cat) => (
                <div key={cat.id} style={{ border: `2px solid ${cat.availableSeats > 0 ? cat.color ?? 'var(--border)' : 'var(--border)'}`, borderRadius: 'var(--radius)', padding: '1rem', opacity: cat.availableSeats > 0 ? 1 : 0.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                    <div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}>
                        <span style={{ width: 12, height: 12, borderRadius: '50%', background: cat.color ?? '#6b7280', display: 'inline-block' }} />
                        {cat.name}
                      </span>
                      {cat.description && <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{cat.description}</p>}
                    </div>
                    <span style={{ fontWeight: 700, fontSize: '1rem', whiteSpace: 'nowrap' }}>
                      {cat.price.toLocaleString('fr-FR')} XAF
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                      {cat.availableSeats > 0 ? `${cat.availableSeats} place${cat.availableSeats > 1 ? 's' : ''} restante${cat.availableSeats > 1 ? 's' : ''}` : 'Complet'}
                    </span>
                    {cat.availableSeats > 0 && (
                      <Link
                        href={`/events/${event.id}/checkout?category=${cat.id}`}
                        style={{ background: cat.color ?? 'var(--primary)', color: '#fff', padding: '0.375rem 0.875rem', borderRadius: 'var(--radius)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 500 }}
                      >
                        Acheter
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
