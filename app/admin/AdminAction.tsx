'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export interface ActionDef {
  label: string
  body: Record<string, unknown>
  color: string
  /** Demande une note (motif) avant d'envoyer */
  withNote?: boolean
  confirm?: string
}

/** Boutons d'action de l'espace admin (PATCH vers une API admin). */
export default function AdminAction({ url, actions }: { url: string; actions: ActionDef[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const needsNote = actions.some((a) => a.withNote)

  async function run(a: ActionDef) {
    if (a.confirm && !window.confirm(a.confirm)) return
    setBusy(true); setError('')
    const res = await fetch(url, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...a.body, ...(a.withNote && note ? { note } : {}) }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setError(data.error ?? 'Erreur'); return }
    setNote('')
    router.refresh()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', minWidth: 200 }}>
      {needsNote && (
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note / motif (facultatif)" maxLength={1000}
          style={{ padding: '0.4rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.8rem' }} />
      )}
      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
        {actions.map((a) => (
          <button key={a.label} disabled={busy} onClick={() => run(a)}
            style={{ padding: '0.4rem 0.7rem', border: 'none', borderRadius: 'var(--radius)', background: a.color, color: '#fff', fontSize: '0.8rem', fontWeight: 600, cursor: busy ? 'wait' : 'pointer' }}>
            {a.label}
          </button>
        ))}
      </div>
      {error && <p style={{ color: 'var(--rca-red)', fontSize: '0.8rem' }}>{error}</p>}
    </div>
  )
}
