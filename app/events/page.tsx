import Link from 'next/link'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import EventTicket from '@/components/EventTicket'
import { prisma } from '@/lib/prisma'
import { EventStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Événements' }

export default async function EventsPage() {
  const events = await prisma.event.findMany({
    where: { status: EventStatus.PUBLISHED, date: { gte: new Date() } },
    include: { organizer: { select: { name: true } }, categories: { orderBy: { price: 'asc' } } },
    orderBy: { date: 'asc' },
  })

  // Regroupement par mois, comme un programme imprimé
  const byMonth = new Map<string, typeof events>()
  for (const e of events) {
    const key = new Date(e.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Africa/Bangui' })
    byMonth.set(key, [...(byMonth.get(key) ?? []), e])
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main className="container-app" style={{ padding: '2.5rem 1rem 0' }}>
        <p className="poster-kicker" style={{ color: 'var(--rca-red)' }}>Le programme</p>
        <h1 style={{ fontSize: 'clamp(2.8rem, 7vw, 4.5rem)', borderBottom: '3px solid var(--ink)', paddingBottom: '0.5rem', marginBottom: '2rem' }}>
          Tous les événements
        </h1>

        {events.length === 0 ? (
          <div style={{ padding: '4rem 1.5rem', textAlign: 'center', border: '2px dashed var(--ink)' }}>
            <span className="stamp" style={{ color: 'var(--rca-blue)', fontSize: '1rem' }}>Affichage libre</span>
            <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>Aucun événement pour le moment.</p>
            <p style={{ marginTop: '0.4rem' }}>
              Vous organisez quelque chose ? <Link href="/devenir-organisateur?next=/dashboard/events/new" style={{ color: 'var(--rca-red)', fontWeight: 700 }}>Créez votre événement</Link>.
            </p>
          </div>
        ) : (
          [...byMonth.entries()].map(([month, list]) => (
            <section key={month} style={{ marginBottom: '2.5rem' }}>
              <h2 style={{ fontSize: '1.6rem', marginBottom: '1rem', display: 'inline-block', background: 'var(--ink)', color: 'var(--paper)', padding: '0.2rem 0.7rem' }}>{month}</h2>
              <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 460px), 1fr))' }}>
                {list.map((e) => (
                  <EventTicket key={e.id} id={e.id} title={e.title} date={e.date} location={e.location} organizer={e.organizer.name}
                    imageUrl={e.imageUrl} minPrice={e.categories.length ? e.categories[0].price : null} />
                ))}
              </div>
            </section>
          ))
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
