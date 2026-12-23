import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TicketStatus, EventStatus } from '@prisma/client'
import Link from 'next/link'
import { getSettings, feeOf, bpsToPercent } from '@/lib/platform'

export default async function DashboardPage() {
  const session = await getSession()
  if (!session) return null

  const [totalEvents, totalTickets, revenue, upcomingEvents] = await Promise.all([
    prisma.event.count({ where: { organizerId: session.sub } }),
    prisma.ticket.count({
      where: { event: { organizerId: session.sub }, status: { in: [TicketStatus.PAID, TicketStatus.USED] } },
    }),
    prisma.payment.aggregate({
      where: { status: 'SUCCESS', ticket: { event: { organizerId: session.sub } } },
      _sum: { amount: true },
    }),
    prisma.event.findMany({
      where: { organizerId: session.sub, status: EventStatus.PUBLISHED, date: { gte: new Date() } },
      include: {
        categories: true,
        _count: { select: { tickets: { where: { status: { in: [TicketStatus.PAID, TicketStatus.USED] } } } } },
      },
      orderBy: { date: 'asc' },
      take: 5,
    }),
  ])

  const settings = await getSettings()
  const gross = revenue._sum.amount ?? 0
  const net = gross - feeOf(gross, settings.ticketFeeBps)

  const stats = [
    { label: 'Événements créés', value: totalEvents, icon: '🎭', color: '#6366f1' },
    { label: 'Billets vendus', value: totalTickets, icon: '🎟️', color: '#f59e0b' },
    { label: 'Revenu total', value: `${gross.toLocaleString('fr-FR')} XAF`, icon: '💰', color: '#10b981' },
    ...(settings.ticketFeeBps > 0
      ? [{ label: `Net après commission (${bpsToPercent(settings.ticketFeeBps)})`, value: `${net.toLocaleString('fr-FR')} XAF`, icon: '🧾', color: '#0ea5e9' }]
      : []),
  ]

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Bonjour, {session.name} 👋</h1>
        <p style={{ color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>Voici un aperçu de votre activité</p>
      </div>

      {/* Cartes stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        {stats.map((stat) => (
          <div key={stat.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{stat.icon}</div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Prochains événements */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontWeight: 700, fontSize: '1.125rem' }}>Prochains événements</h2>
          <Link href="/dashboard/events/new" style={{ background: 'var(--primary)', color: '#fff', padding: '0.5rem 1rem', borderRadius: 'var(--radius)', textDecoration: 'none', fontSize: '0.875rem', fontWeight: 500 }}>
            + Nouvel événement
          </Link>
        </div>
        {upcomingEvents.length === 0 ? (
          <p style={{ color: 'var(--muted-foreground)', textAlign: 'center', padding: '2rem' }}>Aucun événement à venir. <Link href="/dashboard/events/new" style={{ color: 'var(--primary)' }}>Créer le premier →</Link></p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {upcomingEvents.map((ev) => {
              const totalSeats = ev.categories.reduce((s, c) => s + c.totalSeats, 0)
              const soldTickets = ev._count.tickets
              const pct = totalSeats > 0 ? Math.round((soldTickets / totalSeats) * 100) : 0
              return (
                <Link key={ev.id} href={`/dashboard/events/${ev.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', textDecoration: 'none', color: 'inherit' }}>
                  <div>
                    <p style={{ fontWeight: 600 }}>{ev.title}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>
                      {new Date(ev.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })} · {ev.location}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontWeight: 600 }}>{soldTickets} / {totalSeats}</p>
                    <div style={{ width: 100, height: 6, background: 'var(--border)', borderRadius: 3, marginTop: 4 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: pct > 80 ? '#ef4444' : '#10b981', borderRadius: 3 }} />
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: 2 }}>{pct}% vendu</p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
