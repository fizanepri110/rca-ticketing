'use client'
import { useState } from 'react'

const PRESETS = [1000, 2000, 5000, 10000]
const MIN = 500

type Method = 'ORANGE_MONEY' | 'MOOV_MONEY' | 'CINETPAY'

const METHOD_LABEL: Record<Method, string> = {
  ORANGE_MONEY: 'Orange Money',
  MOOV_MONEY: 'Moov Money',
  CINETPAY: 'CinetPay',
}
const METHOD_STYLE: Record<Method, React.CSSProperties> = {
  ORANGE_MONEY: { background: '#ff7900', color: '#000' },
  MOOV_MONEY: { background: 'var(--rca-blue)', color: '#fff' },
  CINETPAY: { background: 'var(--rca-green)', color: '#fff' },
}

export default function DonateForm({ cagnotteId, methods }: { cagnotteId: string; methods: Method[] }) {
  const [amount, setAmount] = useState<number | ''>(2000)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState<Method | undefined>(methods[0])
  const [isPublic, setIsPublic] = useState(true)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!amount || amount < MIN) { setError(`Le don minimum est de ${MIN} F CFA`); return }
    if (!method) { setError("Le paiement en ligne n'est pas encore ouvert."); return }
    if (method === 'CINETPAY' && amount % 5 !== 0) { setError('Avec CinetPay, le montant doit être un multiple de 5 F CFA.'); return }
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

  const label: React.CSSProperties = { display: 'block', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.25rem' }
  const input: React.CSSProperties = { width: '100%', padding: '0.6rem 0.75rem', border: '2px solid var(--ink)', fontSize: '1rem', color: 'var(--ink)' }
  const chip = (active: boolean): React.CSSProperties => ({
    padding: '0.55rem 0.3rem', border: '2px solid var(--ink)', cursor: 'pointer',
    background: active ? 'var(--ink)' : 'var(--paper-light)', color: active ? 'var(--rca-yellow)' : 'var(--ink)',
    fontFamily: 'var(--font-display)', fontSize: '1.05rem', letterSpacing: '0.02em',
  })

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div>
        <span style={label}>Je donne</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
          {PRESETS.map((p) => (
            <button type="button" key={p} onClick={() => setAmount(p)} style={chip(amount === p)}>{p.toLocaleString('fr-FR')}</button>
          ))}
        </div>
      </div>
      <label>
        <span style={label}>ou un autre montant (F CFA, minimum {MIN})</span>
        <input type="number" min={MIN} step={100} required value={amount} onChange={(e) => setAmount(e.target.value ? parseInt(e.target.value, 10) : '')} style={input} />
      </label>
      <label>
        <span style={label}>Votre nom</span>
        <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} style={input} />
      </label>
      <label>
        <span style={label}>Téléphone Mobile Money</span>
        <input required type="tel" placeholder="+236 7X XX XX XX" value={phone} onChange={(e) => setPhone(e.target.value)} style={input} />
      </label>
      {methods.length === 0 ? (
        <p style={{ fontWeight: 700, color: 'var(--rca-red)' }}>Le paiement en ligne n&apos;est pas encore ouvert. Revenez bientôt.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(methods.length, 3)}, 1fr)`, gap: '0.4rem' }}>
          {methods.map((m) => (
            <button key={m} type="button" onClick={() => setMethod(m)} style={{ ...chip(method === m), ...(method === m ? METHOD_STYLE[m] : {}) }}>{METHOD_LABEL[m]}</button>
          ))}
        </div>
      )}
      <label>
        <span style={label}>Un petit mot (facultatif)</span>
        <textarea maxLength={280} rows={2} value={message} onChange={(e) => setMessage(e.target.value)} style={input} />
      </label>
      <label style={{ fontSize: '0.9rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <input type="checkbox" checked={!isPublic} onChange={(e) => setIsPublic(!e.target.checked)} style={{ width: 18, height: 18 }} />
        Ne pas afficher mon nom (don anonyme)
      </label>
      {error && <p role="alert" style={{ color: 'var(--rca-red)', fontWeight: 700 }}>{error}</p>}
      <button type="submit" disabled={loading} className="btn btn-red" style={{ fontSize: '1.3rem', padding: '0.9rem' }}>
        {loading ? 'Un instant…' : `Je donne ${amount ? amount.toLocaleString('fr-FR') + ' F' : ''}`}
      </button>
      <p className="mono" style={{ fontSize: '0.72rem', textAlign: 'center' }}>Sans compte. Votre numéro n&apos;est jamais affiché.</p>
    </form>
  )
}
