'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface TicketView {
  id: string
  status: 'PENDING_PAYMENT' | 'PAID' | 'USED' | 'CANCELLED'
  event: { title: string; date: string; location: string }
  category: { name: string; price: number }
  qrDataUrl: string | null
}

const POLL_MS = 3000
const MAX_POLLS = 100 // ≈ 5 minutes

export default function ConfirmationPage() {
  const [ticket, setTicket] = useState<TicketView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const ticketId = new URLSearchParams(window.location.search).get('ticketId')
    if (!ticketId) { setError('Billet non précisé.'); return }

    let polls = 0
    let timer: ReturnType<typeof setTimeout>
    const load = async () => {
      const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`)
      if (res.status === 401) {
        window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
        return
      }
      if (!res.ok) { setError('Billet introuvable.'); return }
      const data: TicketView = await res.json()
      setTicket(data)
      // Tant que le paiement n'est pas confirmé, on revérifie régulièrement
      if (data.status === 'PENDING_PAYMENT' && ++polls < MAX_POLLS) timer = setTimeout(load, POLL_MS)
    }
    load().catch(() => setError('Erreur réseau. Rechargez la page.'))
    return () => clearTimeout(timer)
  }, [])

  const box: React.CSSProperties = {
    maxWidth: 480, margin: '3rem auto', padding: '2rem', textAlign: 'center',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)',
  }

  if (error) {
    return <main style={box}><p>❌ {error}</p><p style={{ marginTop: '1rem' }}><Link href="/tickets" style={{ color: 'var(--primary)' }}>Mes billets</Link></p></main>
  }
  if (!ticket) return <main style={box}><p>⏳ Chargement…</p></main>

  return (
    <main style={box}>
      {ticket.status === 'PENDING_PAYMENT' && (
        <>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem' }}>⏳ Paiement en cours de confirmation</h1>
          <p style={{ color: 'var(--muted-foreground)' }}>
            Validez le paiement sur votre téléphone si ce n&apos;est pas déjà fait. Cette page se met à jour toute seule.
          </p>
        </>
      )}
      {(ticket.status === 'PAID' || ticket.status === 'USED') && (
        <>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem', color: '#16a34a' }}>✅ Paiement confirmé</h1>
          <p style={{ marginBottom: '1rem' }}>Voici votre billet. Vous le retrouverez à tout moment dans « Mes billets ».</p>
          {ticket.qrDataUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ticket.qrDataUrl} alt="QR code du billet" width={260} height={260} style={{ maxWidth: '100%', height: 'auto' }} />
          )}
        </>
      )}
      {ticket.status === 'CANCELLED' && (
        <>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem', color: '#dc2626' }}>❌ Paiement non abouti</h1>
          <p style={{ color: 'var(--muted-foreground)' }}>Aucun montant n&apos;a été validé pour ce billet. Vous pouvez réessayer.</p>
        </>
      )}

      <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)', fontSize: '0.9rem' }}>
        <strong>{ticket.event.title}</strong> · {ticket.category.name} · {ticket.category.price.toLocaleString('fr-FR')} XAF
      </div>
      <p style={{ marginTop: '1.25rem' }}>
        <Link href="/tickets" style={{ color: 'var(--primary)' }}>Mes billets</Link>
        {' · '}
        <Link href="/events" style={{ color: 'var(--primary)' }}>Événements</Link>
      </p>
    </main>
  )
}
