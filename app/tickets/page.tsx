import Link from 'next/link'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import { generateQRImage } from '@/lib/qr'
import { TicketStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'

export const dynamic = 'force-dynamic'

const STATUS_LABEL: Record<TicketStatus, { label: string; color: string }> = {
  PENDING_PAYMENT: { label: 'En attente', color: 'var(--rca-blue)' },
  PAID:            { label: 'Valable', color: 'var(--rca-green)' },
  USED:            { label: 'Utilisé', color: '#5f5646' },
  CANCELLED:       { label: 'Annulé', color: 'var(--rca-red)' },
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
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main className="container-app" style={{ padding: '2.5rem 1rem 0', maxWidth: 1000 }}>
        <p className="poster-kicker" style={{ color: 'var(--rca-red)' }}>Mon portefeuille</p>
        <h1 style={{ fontSize: 'clamp(2.6rem, 6vw, 4rem)', borderBottom: '3px solid var(--ink)', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>Mes billets</h1>
        <p style={{ marginBottom: '2rem' }}>
          Montrez le QR code à l&apos;entrée. Il ne marche qu&apos;une seule fois : ne l&apos;envoyez à personne.
        </p>

        {withQR.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', border: '2px dashed var(--ink)' }}>
            <p style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Vous n&apos;avez pas encore de billet.</p>
            <Link href="/events" className="btn">Voir l&apos;affiche →</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))' }}>
            {withQR.map((t) => {
              const st = STATUS_LABEL[t.status]
              return (
                <article key={t.id} style={{ background: 'var(--paper-light)', border: '2px solid var(--ink)', display: 'flex', flexDirection: 'column', opacity: t.status === TicketStatus.USED ? 0.7 : 1 }}>
                  <div style={{ background: t.category.color ?? 'var(--rca-blue)', color: '#fff', padding: '0.6rem 1rem', borderBottom: '2px solid var(--ink)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="poster-title" style={{ fontSize: '1.3rem' }}>{t.category.name}</span>
                    <span className="poster-kicker" style={{ fontSize: '0.65rem' }}>Entrée · 1 pers.</span>
                  </div>
                  <div style={{ padding: '1rem', position: 'relative' }}>
                    <h2 style={{ fontSize: '1.6rem' }}>{t.event.title}</h2>
                    <p className="mono" style={{ fontSize: '0.8rem', marginTop: '0.4rem' }}>
                      {t.event.date.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Bangui' })}<br />
                      {t.event.location}
                    </p>
                    {t.qrDataUrl && (
                      <div style={{ marginTop: '1rem', padding: '0.5rem', background: '#fff', border: '2px solid var(--ink)' }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={t.qrDataUrl} alt="QR code du billet" width={240} height={240} style={{ display: 'block', margin: '0 auto', maxWidth: '100%', height: 'auto' }} />
                      </div>
                    )}
                    {t.status === TicketStatus.PENDING_PAYMENT && (
                      <Link href={`/tickets/confirmation?ticketId=${t.id}`} className="mono" style={{ display: 'inline-block', marginTop: '1rem', fontWeight: 700, color: 'var(--rca-blue)' }}>
                        Voir l&apos;état du paiement →
                      </Link>
                    )}
                    <span className="stamp" style={{ position: 'absolute', right: 12, top: 12, color: st.color, background: 'var(--paper-light)' }}>{st.label}</span>
                  </div>
                  {/* Talon */}
                  <div style={{ marginTop: 'auto', borderTop: '2px dashed var(--ink)', padding: '0.6rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--rca-yellow)' }}>
                    <span className="poster-title" style={{ fontSize: '1.1rem' }}>Billet<span style={{ color: 'var(--rca-red)' }}>RCA</span></span>
                    <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.12em' }}>N° {t.id.slice(-8).toUpperCase()}</span>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
