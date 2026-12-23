'use client'

import { useEffect, useState } from 'react'

export default function Simulator() {
  const [orderId, setOrderId] = useState('')
  const [kind, setKind] = useState<'ticket' | 'contribution'>('ticket')
  const [method, setMethod] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    setOrderId(q.get('id') ?? q.get('ticketId') ?? '')
    setKind(q.get('kind') === 'contribution' ? 'contribution' : 'ticket')
    const m = q.get('method')
    setMethod(m === 'moov' ? 'Moov Money' : m === 'cinetpay' ? 'CinetPay' : 'Orange Money')
  }, [])

  async function simulate(success: boolean) {
    setBusy(true)
    setError('')
    const res = await fetch('/api/payments/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id: orderId, success }),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? 'Erreur')
      setBusy(false)
      return
    }
    window.location.href = kind === 'contribution'
      ? `/cagnottes/merci?c=${encodeURIComponent(orderId)}`
      : `/tickets/confirmation?ticketId=${encodeURIComponent(orderId)}`
  }

  const btn = (bg: string): React.CSSProperties => ({
    flex: 1, padding: '0.875rem', border: 'none', borderRadius: 'var(--radius)',
    background: bg, color: '#fff', fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer',
  })

  return (
    <main style={{
      maxWidth: 480, margin: '3rem auto', padding: '2rem', textAlign: 'center',
      background: 'var(--card)', border: '2px dashed #d97706', borderRadius: 'calc(var(--radius) * 2)',
    }}>
      <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#d97706', letterSpacing: 1 }}>MODE TEST — AUCUN ARGENT RÉEL</p>
      <h1 style={{ fontSize: '1.4rem', fontWeight: 700, margin: '0.75rem 0' }}>Simulateur {method}</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem' }}>
        Cette page remplace celle de l&apos;opérateur pendant les tests. Choisissez le résultat du paiement.
      </p>
      {error && <p style={{ color: 'var(--rca-red)', marginBottom: '1rem' }}>❌ {error}</p>}
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <button disabled={busy || !orderId} onClick={() => simulate(true)} style={btn('var(--rca-green)')}>✅ Paiement réussi</button>
        <button disabled={busy || !orderId} onClick={() => simulate(false)} style={btn('var(--rca-red)')}>❌ Paiement refusé</button>
      </div>
    </main>
  )
}
