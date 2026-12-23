'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function ApplicationForm() {
  const router = useRouter()
  const [organization, setOrganization] = useState('')
  const [motivation, setMotivation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const res = await fetch('/api/organizer-applications', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organization, motivation }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setError(data.error ?? 'Erreur'); return }
    router.refresh()
  }

  const input: React.CSSProperties = { width: '100%', padding: '0.625rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--background)', color: 'var(--foreground)' }
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <label style={{ fontSize: '0.9rem', fontWeight: 500 }}>
        Nom de votre structure (association, groupe, salle, artiste…)
        <input required minLength={2} maxLength={120} value={organization} onChange={(e) => setOrganization(e.target.value)} style={input} />
      </label>
      <label style={{ fontSize: '0.9rem', fontWeight: 500 }}>
        Présentez-vous et décrivez vos projets (événements, cagnottes…)
        <textarea required minLength={30} maxLength={3000} rows={6} value={motivation} onChange={(e) => setMotivation(e.target.value)} style={input} />
      </label>
      {error && <p role="alert" style={{ color: '#dc2626' }}>{error}</p>}
      <button disabled={busy} style={{ padding: '0.75rem', border: 'none', borderRadius: 'var(--radius)', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
        Envoyer ma demande
      </button>
    </form>
  )
}
