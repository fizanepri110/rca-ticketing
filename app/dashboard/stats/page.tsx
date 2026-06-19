import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TicketStatus } from '@prisma/client'

export default async function StatsPage() {
  const session = await getSession()
  if (!session) return null

  // Revenus des 7 derniers jours
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const [recentPayments, ticketsByStatus, topEvents] = await Promise.all([
    prisma.payment.findMany({
      where: { status: 'SUCCESS', ticket: { event: { organizerId: session.sub } }, createdAt: { gte: sevenDaysAgo } },
      orderBy: { createdAt: 'asc' },
      select: { amount: true, createdAt: true, method: true },
    }),
    prisma.ticket.groupBy({
      by: ['status'],
      where: { event: { organizerId: session.sub } },
      _count: true,
    }),
    prisma.event.findMany({
      where: { organizerId: session.sub },
      include: {
        _count: { select: { tickets: { where: { status: { in: [TicketStatus.PAID, TicketStatus.USED] } } } } },
        categories: true,
      },
      orderBy: { date: 'desc' },
      take: 5,
    }),
  ])

  const totalRevenue7d = recentPayments.reduce((s, p) => s + p.amount, 0)
  const methodStats = recentPayments.reduce<Record<string, number>>((acc, p) => {
    acc[p.method] = (acc[p.method] ?? 0) + p.amount
    return acc
  }, {})

  const statusLabels: Record<string, { label: string; color: string }> = {
    PENDING_PAYMENT: { label: 'En attente', color: '#f59e0b' },
    PAID: { label: 'Payés', color: '#10b981' },
    USED: { label: 'Utilisés', color: '#6366f1' },
    CANCELLED: { label: 'Annulés', color: '#ef4444' },
  }

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Statistiques</h1>
        <p style={{ color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>Analyse de vos performances</p>
      </div>

      {/* Revenus 7 jours */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
          <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginBottom: '0.5rem' }}>💰 Revenus (7 jours)</p>
          <p style={{ fontSize: '1.75rem', fontWeight: 800, color: '#10b981' }}>{totalRevenue7d.toLocaleString('fr-FR')} XAF</p>
        </div>
        {Object.entries(methodStats).map(([method, amount]) => (
          <div key={method} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
            <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
              {method === 'ORANGE_MONEY' ? '🟠' : '🔵'} {method.replace('_', ' ')}
            </p>
            <p style={{ fontSize: '1.5rem', fontWeight: 800 }}>{amount.toLocaleString('fr-FR')} XAF</p>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        {/* Statuts des billets */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
          <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>🎟️ Statuts des billets</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {ticketsByStatus.map((item) => {
              const info = statusLabels[item.status] ?? { label: item.status, color: '#6b7280' }
              return (
                <div key={item.status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.625rem 0.875rem', background: 'var(--muted)', borderRadius: 'var(--radius)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: info.color, display: 'inline-block' }} />
                    {info.label}
                  </span>
                  <strong>{item._count}</strong>
                </div>
              )
            })}
          </div>
        </div>

        {/* Top événements */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
          <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>🏆 Top événements</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {topEvents.map((ev, i) => {
              const total = ev.categories.reduce((s, c) => s + c.totalSeats, 0)
              const sold = ev._count.tickets
              return (
                <div key={ev.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '1.25rem', minWidth: 28, textAlign: 'center' }}>
                    {['🥇', '🥈', '🥉', '4️⃣', '5️⃣'][i]}
                  </span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 500, fontSize: '0.875rem' }}>{ev.title}</p>
                    <div style={{ width: '100%', height: 4, background: 'var(--border)', borderRadius: 2, marginTop: 4 }}>
                      <div style={{ width: `${total > 0 ? (sold / total) * 100 : 0}%`, height: '100%', background: '#6366f1', borderRadius: 2 }} />
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: 2 }}>{sold}/{total} billets</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
