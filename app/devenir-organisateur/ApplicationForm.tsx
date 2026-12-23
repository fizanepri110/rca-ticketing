'use client'
import { useState } from 'react'

/** Un clic : le compte devient organisateur et arrive dans son espace. */
export default function ApplicationForm({ next = '/dashboard' }: { next?: string }) {
  const [organization, setOrganization] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const res = await fetch('/api/organizer-applications', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organization }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) { setBusy(false); setError(data.error ?? 'Erreur'); return }
    // Rechargement complet : le menu doit voir le nouveau rôle
    window.location.href = next
  }

  const input: React.CSSProperties = { width: '100%', padding: '0.7rem', border: '2px solid var(--ink)', background: 'var(--paper-light)', color: 'var(--ink)', fontSize: '1rem', marginTop: '0.3rem' }
  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <label style={{ fontSize: '0.9rem', fontWeight: 700 }}>
        Nom de votre structure, groupe ou projet (facultatif)
        <input maxLength={120} value={organization} onChange={(e) => setOrganization(e.target.value)} style={input} placeholder="Ex : Association Bangui Culture" />
      </label>
      {error && <p role="alert" style={{ color: 'var(--rca-red)', fontWeight: 700 }}>{error}</p>}
      <button disabled={busy} className="btn btn-red" style={{ fontSize: '1.2rem' }}>
        {busy ? 'Un instant…' : 'Ouvrir mon espace organisateur'}
      </button>
    </form>
  )
}
