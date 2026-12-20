import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TicketStatus } from '@prisma/client'
import { EVENT_STATUS } from '@/lib/labels'
import EventActions from './EventActions'

export const dynamic = 'force-dynamic'

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return null
  const { id } = await params

  const event = await prisma.event.findUnique({
    where: { id },
    include: { categories: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!event || event.organizerId !== session.sub) notFound()

  const sold = await prisma.ticket.groupBy({
    by: ['categoryId', 'status'],
    where: { eventId: id, status: { in: [TicketStatus.PAID, TicketStatus.USED] } },
    _count: true,
  })
  const soldBy = (catId: string, status?: TicketStatus) =>
    sold.filter((s) => s.categoryId === catId && (!status || s.status === status))
        .reduce((n, s) => n + s._count, 0)

  const st = EVENT_STATUS[event.status]
  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', marginBottom: '1.5rem' }
  const toLocalInput = (d: Date) => new Date(d.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16) // Bangui = UTC+1

  return (
    <div style={{ maxWidth: 900 }}>
      <Link href="/dashboard/events" style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', textDecoration: 'none' }}>← Mes événements</Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.75rem 0 1.5rem', flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>{event.title}</h1>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: 999, background: st.bg, color: st.color }}>{st.label}</span>
      </div>

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>Ventes par catégorie</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--muted-foreground)' }}>
              <th style={{ padding: '0.5rem' }}>Catégorie</th><th style={{ padding: '0.5rem' }}>Prix</th>
              <th style={{ padding: '0.5rem' }}>Vendus</th><th style={{ padding: '0.5rem' }}>Entrés</th><th style={{ padding: '0.5rem' }}>Places libres</th>
            </tr>
          </thead>
          <tbody>
            {event.categories.map((c) => (
              <tr key={c.id} style={{ borderTop: '1px solid var(--border)' }}>
                <td style={{ padding: '0.5rem' }}>{c.name}</td>
                <td style={{ padding: '0.5rem' }}>{c.price.toLocaleString('fr-FR')} XAF</td>
                <td style={{ padding: '0.5rem' }}>{soldBy(c.id)} / {c.totalSeats}</td>
                <td style={{ padding: '0.5rem' }}>{soldBy(c.id, TicketStatus.USED)}</td>
                <td style={{ padding: '0.5rem' }}>{c.availableSeats}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <EventActions
        eventId={event.id}
        status={event.status}
        initial={{
          title: event.title,
          description: event.description,
          date: toLocalInput(event.date),
          location: event.location,
          imageUrl: event.imageUrl ?? '',
        }}
      />
    </div>
  )
}
