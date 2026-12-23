'use client'
import { useState } from 'react'

const PRESETS = [1000, 2000, 5000, 10000]
const MIN = 500

export default function DonateForm({ cagnotteId }: { cagnotteId: string }) {
  const [amount, setAmount] = useState<number | ''>(2000)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState<'ORANGE_MONEY' | 'MOOV_MONEY'>('ORANGE_MONEY')
  const [isPublic, setIsPublic] = useState(true)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!amount || amount < MIN) { setError(`Le don minimum est de ${MIN} F CFA`); return }
    setLoading(true)
    try {
      const res = await fetch(`/api/cagnottes/${cagnotteId}/contributions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, amount, method, isPublic, message: message || undefined }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? 'Erreur'); setLoading(false); return }
      window.location.href = data.payUrl
    } catch {
      setError('Connexion impossible. Réessayez.')
      setLoading(false)
    }
  }

  const input = { width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.95rem', background: 'var(--background)' } as const
  const chip = (active: boolean) => ({ padding: '0.5rem', borderRadius: 'var(--radius)', border: active ? '2px solid #16a34a' : '1px solid var(--border)', background: active ? '#dcfce7' : 'var(--background)', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' }) as const

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
        {PRESETS.map((p) => (
          <button type="button" key={p} onClick={() => setAmount(p)} style={chip(amount === p)}>{p.toLocaleString('fr-FR')}</button>
        ))}
      </div>
      <label style={{ fontSize: '0.85rem' }}>
        Montant (F CFA)
        <input type="number" min={MIN} step={100} required value={amount} onChange={(e) => setAmount(e.target.value ? parseInt(e.target.value, 10) : '')} style={input} />
      </label>
      <label style={{ fontSize: '0.85rem' }}>
        Votre nom
        <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} style={input} />
      </label>
      <label style={{ fontSize: '0.85rem' }}>
        Téléphone Mobile Money
        <input required type="tel" placeholder="+236 7X XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} style={input} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem' }}>
        <button type="button" onClick={() => setMethod('ORANGE_MONEY')} style={chip(method === 'ORANGE_MONEY')}>🟠 Orange Money</button>
        <button type="button" onClick={() => setMethod('MOOV_MONEY')} style={chip(method === 'MOOV_MONEY')}>🔵 Moov Money</button>
      </div>
      <label style={{ fontSize: '0.85rem' }}>
        Un petit mot (facultatif)
        <textarea maxLength={280} rows={2} value={message} onChange={(e) => setMessage(e.target.value)} style={input} />
      </label>
      <label style={{ fontSize: '0.85rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input type="checkbox" checked={!isPublic} onChange={(e) => setIsPublic(!e.target.checked)} />
        Ne pas afficher mon nom (don anonyme)
      </label>
      {error && <p role="alert" style={{ color: '#dc2626', fontSize: '0.85rem' }}>{error}</p>}
      <button type="submit" disabled={loading} style={{ padding: '0.85rem', background: '#16a34a', color: 'white', border: 'none', borderRadius: 'var(--radius)', fontWeight: 700, fontSize: '1rem', cursor: loading ? 'wait' : 'pointer' }}>
        {loading ? 'Redirection vers le paiement…' : `Donner ${amount ? amount.toLocaleString('fr-FR') + ' F CFA' : ''}`}
      </button>
      <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', textAlign: 'center' }}>Aucun compte nécessaire. Votre numéro n&apos;est jamais affiché.</p>
    </form>
  )
}
