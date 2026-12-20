import Link from 'next/link'
import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TicketStatus } from '@prisma/client'
import { EVENT_STATUS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function MyEventsPage() {
  const session = await getSession()
  if (!session) return null

  const events = await prisma.event.findMany({
    where: { organizerId: session.sub },
    include: {
      categories: { select: { totalSeats: true } },
      _count: { select: { tickets: { where: { status: { in: [TicketStatus.PAID, TicketStatus.USED] } } } } },
    },
    orderBy: { date: 'desc' },
  })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Mes événements</h1>
        <Link href="/dashboard/events/new" style={{ background: 'var(--primary)', color: '#fff', padding: '0.5rem 1rem', borderRadius: 'var(--radius)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 500 }}>
          + Nouvel événement
        </Link>
      </div>

      {events.length === 0 ? (
        <p style={{ color: 'var(--muted-foreground)', textAlign: 'center', padding: '3rem' }}>
          Aucun événement. <Link href="/dashboard/events/new" style={{ color: 'var(--primary)' }}>Créer le premier →</Link>
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {events.map((ev) => {
            const st = EVENT_STATUS[ev.status]
            const capacity = ev.categories.reduce((n, c) => n + c.totalSeats, 0)
            return (
              <Link key={ev.id} href={`/dashboard/events/${ev.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', textDecoration: 'none', color: 'inherit', gap: '1rem' }}>
                <div>
                  <p style={{ fontWeight: 600 }}>{ev.title}</p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>
                    {ev.date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Bangui' })} · {ev.location}
                  </p>
                </div>
                <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: 999, background: st.bg, color: st.color }}>{st.label}</span>
                  <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{ev._count.tickets} / {capacity} vendus</p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
