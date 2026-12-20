import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { generateQRImage } from '@/lib/qr'
import { TicketStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'

export const dynamic = 'force-dynamic'

const STATUS_LABEL: Record<TicketStatus, { label: string; color: string }> = {
  PENDING_PAYMENT: { label: 'Paiement en attente', color: '#d97706' },
  PAID:            { label: 'Valide', color: '#16a34a' },
  USED:            { label: 'Utilisé', color: '#6b7280' },
  CANCELLED:       { label: 'Annulé', color: '#dc2626' },
}

export default async function MyTicketsPage() {
  const session = await getSession()
  if (!session) redirect('/auth/login?next=/tickets')

  const tickets = await prisma.ticket.findMany({
    where: { clientId: session.sub, status: { not: TicketStatus.CANCELLED } },
    include: {
      event: { select: { title: true, date: true, location: true } },
      category: { select: { name: true, color: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  const withQR = await Promise.all(tickets.map(async (t) => ({
    ...t,
    qrDataUrl: t.status === TicketStatus.PAID
      ? await generateQRImage(t.qrCode, t.id, t.eventId, 240)
      : null,
  })))

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      <SiteNav />
      <main style={{ maxWidth: 900, margin: '0 auto', padding: '2rem 1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>Mes billets</h1>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem' }}>
          Présentez le QR code à l&apos;entrée. Il n&apos;est valable qu&apos;une seule fois : ne le partagez pas.
        </p>

        {withQR.length === 0 ? (
          <p style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted-foreground)' }}>
            Vous n&apos;avez pas encore de billet. <Link href="/events" style={{ color: 'var(--primary)' }}>Voir les événements →</Link>
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {withQR.map((t) => {
              const st = STATUS_LABEL[t.status]
              return (
                <article key={t.id} style={{ border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.25rem', background: 'var(--card)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: t.category.color ?? 'inherit' }}>{t.category.name}</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: st.color }}>{st.label}</span>
                  </div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{t.event.title}</h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)', marginBottom: '1rem' }}>
                    {t.event.date.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Bangui' })}<br />
                    {t.event.location}
                  </p>
                  {t.qrDataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.qrDataUrl} alt="QR code du billet" width={240} height={240} style={{ display: 'block', margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
                  )}
                  {t.status === TicketStatus.PENDING_PAYMENT && (
                    <Link href={`/tickets/confirmation?ticketId=${t.id}`} style={{ fontSize: '0.85rem', color: 'var(--primary)' }}>
                      Voir l&apos;état du paiement →
                    </Link>
                  )}
                  <p style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '0.75rem', textAlign: 'center' }}>
                    Billet n° {t.id.slice(-8).toUpperCase()}
                  </p>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
