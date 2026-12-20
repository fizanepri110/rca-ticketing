'use client'

import { useEffect, useState } from 'react'

interface ControllerRow {
  id: string
  createdAt: string
  user: { name: string; phone: string }
}

export default function ControllersPage() {
  const [rows, setRows] = useState<ControllerRow[]>([])
  const [form, setForm] = useState({ name: '', phone: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = async () => {
    const res = await fetch('/api/controllers')
    if (res.ok) setRows(await res.json())
  }
  useEffect(() => { load() }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const res = await fetch('/api/controllers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMessage({ ok: false, text: data.error ?? 'Erreur' }); return }
    setMessage({ ok: true, text: `${form.name} peut maintenant se connecter et scanner vos billets.` })
    setForm({ name: '', phone: '', password: '' })
    load()
  }

  async function remove(row: ControllerRow) {
    if (!window.confirm(`Retirer ${row.user.name} ? Il ne pourra plus scanner vos billets.`)) return
    const res = await fetch(`/api/controllers/${row.id}`, { method: 'DELETE' })
    if (res.ok) load()
  }

  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', marginBottom: '1.5rem' }
  const input: React.CSSProperties = { width: '100%', padding: '0.625rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.95rem', background: 'var(--background)', color: 'var(--foreground)' }
  const label: React.CSSProperties = { display: 'block', fontWeight: 500, fontSize: '0.85rem', marginBottom: '0.3rem' }

  return (
    <div style={{ maxWidth: 800 }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>Contrôleurs</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem' }}>
        Les contrôleurs scannent les billets à l&apos;entrée, uniquement pour vos événements. Ils se connectent avec leur numéro et le mot de passe choisi ici.
      </p>

      {message && (
        <p style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius)', background: message.ok ? '#d1fae5' : '#fee2e2', color: message.ok ? '#065f46' : '#991b1b' }}>
          {message.ok ? '✅' : '❌'} {message.text}
        </p>
      )}

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>Ajouter un contrôleur</h2>
        <form onSubmit={add} style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <div><label style={label}>Nom</label><input style={input} required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label style={label}>Téléphone</label><input style={input} type="tel" required placeholder="+236…" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label style={label}>Mot de passe (8 caractères min.)</label><input style={input} type="text" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" disabled={busy} style={{ width: '100%', padding: '0.65rem', border: 'none', borderRadius: 'var(--radius)', background: 'var(--primary)', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
              {busy ? '…' : 'Ajouter'}
            </button>
          </div>
        </form>
        <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)', marginTop: '0.75rem' }}>
          Si ce contrôleur travaille déjà pour un autre organisateur, laissez le mot de passe vide.
        </p>
      </section>

      <section style={card}>
        <h2 style={{ fontWeight: 700, marginBottom: '1rem' }}>Vos contrôleurs ({rows.length})</h2>
        {rows.length === 0 ? (
          <p style={{ color: 'var(--muted-foreground)' }}>Aucun contrôleur pour l&apos;instant.</p>
        ) : rows.map((r) => (
          <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderTop: '1px solid var(--border)' }}>
            <div>
              <p style={{ fontWeight: 600 }}>{r.user.name}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>{r.user.phone}</p>
            </div>
            <button onClick={() => remove(r)} style={{ background: 'none', border: '1px solid #fecaca', color: '#dc2626', padding: '0.4rem 0.8rem', borderRadius: 'var(--radius)', cursor: 'pointer' }}>
              Retirer
            </button>
          </div>
        ))}
      </section>
    </div>
  )
}
