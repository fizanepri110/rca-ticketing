'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Status = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED'

interface Props {
  eventId: string
  status: Status
  initial: { title: string; description: string; date: string; location: string; imageUrl: string }
}

export default function EventActions({ eventId, status, initial }: Props) {
  const router = useRouter()
  const [form, setForm] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function send(method: 'PATCH' | 'DELETE', body?: unknown, okText = 'Enregistré') {
    setBusy(true)
    setMessage(null)
    const res = await fetch(`/api/events/${eventId}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMessage({ ok: false, text: data.error ?? 'Erreur' }); return }
    setMessage({ ok: true, text: okText })
    router.refresh()
  }

  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', marginBottom: '1.5rem' }
  const input: React.CSSProperties = { width: '100%', padding: '0.625rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.95rem', background: 'var(--background)', color: 'var(--foreground)' }
  const label: React.CSSProperties = { display: 'block', fontWeight: 500, fontSize: '0.85rem', marginBottom: '0.3rem' }
  const btn = (bg: string): React.CSSProperties => ({ padding: '0.625rem 1.1rem', border: 'none', borderRadius: 'var(--radius)', background: bg, color: '#fff', fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 })

  if (status === 'CANCELLED') {
    return <section style={card}><p>Cet événement est annulé. Il n&apos;est plus visible ni modifiable.</p></section>
  }

  return (
    <>
      {message && (
        <p style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius)', background: message.ok ? '#d1fae5' : '#fee2e2', color: message.ok ? '#065f46' : '#991b1b' }}>
          {message.ok ? '✅' : '❌'} {message.text}
        </p>
      )}

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Mise en vente</h2>
        {status === 'DRAFT' ? (
          <>
            <p style={{ color: 'var(--muted-foreground)', marginBottom: '1rem', fontSize: '0.9rem' }}>
              L&apos;événement est en brouillon : personne ne le voit. Publiez-le pour ouvrir la vente des billets.
            </p>
            <button disabled={busy} style={btn('#16a34a')} onClick={() => send('PATCH', { status: 'PUBLISHED' }, 'Événement publié : la vente est ouverte')}>
              🚀 Publier et ouvrir la vente
            </button>
          </>
        ) : (
          <>
            <p style={{ color: 'var(--muted-foreground)', marginBottom: '1rem', fontSize: '0.9rem' }}>
              L&apos;événement est visible et les billets sont en vente.
            </p>
            <button disabled={busy} style={btn('#6b7280')} onClick={() => send('PATCH', { status: 'DRAFT' }, 'Vente suspendue')}>
              ⏸ Suspendre la vente
            </button>
          </>
        )}
      </section>

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>Modifier les informations</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send('PATCH', { ...form, date: new Date(`${form.date}:00+01:00`).toISOString() })
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
        >
          <div><label style={label}>Titre</label><input style={input} required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label style={label}>Description</label><textarea style={{ ...input, minHeight: 100 }} required minLength={10} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><label style={label}>Date et heure (heure de Bangui)</label><input style={input} type="datetime-local" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div><label style={label}>Lieu</label><input style={input} required minLength={3} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          <div><label style={label}>Image (lien, facultatif)</label><input style={input} type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></div>
          <div><button type="submit" disabled={busy} style={btn('var(--primary)')}>Enregistrer</button></div>
        </form>
      </section>

      <section style={{ ...card, borderColor: '#fecaca' }}>
        <h2 style={{ fontWeight: 700, marginBottom: '0.5rem', color: '#991b1b' }}>Annuler l&apos;événement</h2>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '1rem', fontSize: '0.9rem' }}>
          Définitif. Les billets déjà vendus ne sont pas remboursés automatiquement : il faudra le faire avec l&apos;opérateur.
        </p>
        <button
          disabled={busy}
          style={btn('#dc2626')}
          onClick={() => { if (window.confirm('Annuler définitivement cet événement ?')) send('DELETE', undefined, 'Événement annulé') }}
        >
          Annuler l&apos;événement
        </button>
      </section>
    </>
  )
}
