import { getSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { TicketStatus } from '@prisma/client'

const STATUS_STYLE: Record<TicketStatus, { label: string; bg: string; color: string }> = {
  PENDING_PAYMENT: { label: 'En attente', bg: '#fef3c7', color: '#92400e' },
  PAID:            { label: 'Payé',        bg: '#d1fae5', color: '#065f46' },
  USED:            { label: 'Utilisé',     bg: '#e0e7ff', color: '#3730a3' },
  CANCELLED:       { label: 'Annulé',      bg: '#fee2e2', color: '#991b1b' },
}

export default async function TicketsPage() {
  const session = await getSession()
  if (!session) return null

  const tickets = await prisma.ticket.findMany({
    where: { event: { organizerId: session.sub } },
    include: {
      client: { select: { name: true, phone: true } },
      event: { select: { title: true, date: true } },
      category: { select: { name: true, color: true } },
      payment: { select: { amount: true, method: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Billets vendus</h1>
        <p style={{ color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{tickets.length} billet{tickets.length > 1 ? 's' : ''} au total</p>
      </div>

      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)', background: 'var(--muted)' }}>
                {['Client', 'Téléphone', 'Événement', 'Catégorie', 'Montant', 'Méthode', 'Statut', 'Scanné le'].map((h) => (
                  <th key={h} style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 600, color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr><td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: 'var(--muted-foreground)' }}>Aucun billet vendu pour le moment</td></tr>
              ) : tickets.map((t) => {
                const st = STATUS_STYLE[t.status]
                return (
                  <tr key={t.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>{t.client.name}</td>
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--muted-foreground)' }}>{t.client.phone}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>{t.event.title}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 10, height: 10, borderRadius: '50%', background: t.category.color ?? '#6b7280', flexShrink: 0 }} />
                        {t.category.name}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 500 }}>{t.payment ? `${t.payment.amount.toLocaleString('fr-FR')} XAF` : '–'}</td>
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--muted-foreground)' }}>{t.payment?.method.replace('_', ' ') ?? '–'}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span style={{ background: st.bg, color: st.color, padding: '0.25rem 0.625rem', borderRadius: 9999, fontSize: '0.75rem', fontWeight: 600 }}>
                        {st.label}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}>
                      {t.scannedAt ? new Date(t.scannedAt).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
