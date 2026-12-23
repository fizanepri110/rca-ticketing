'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export interface CagnotteFormValues {
  title: string
  description: string
  goalAmount: string
  endDate: string // AAAA-MM-JJ
  imageUrl: string
  eventId: string
}

interface Props {
  mode: 'create' | 'edit'
  cagnotteId?: string
  initial: CagnotteFormValues
  events: { id: string; title: string }[]
}

export default function CagnotteForm({ mode, cagnotteId, initial, events }: Props) {
  const router = useRouter()
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [publish, setPublish] = useState(true)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const body = {
      title: f.title,
      description: f.description,
      goalAmount: parseInt(f.goalAmount, 10),
      // Fin de journée, heure de Bangui (UTC+1)
      endDate: new Date(`${f.endDate}T23:59:00+01:00`).toISOString(),
      imageUrl: f.imageUrl,
      eventId: f.eventId,
      ...(mode === 'create' ? { publish } : {}),
    }
    const res = await fetch(mode === 'create' ? '/api/cagnottes' : `/api/cagnottes/${cagnotteId}`, {
      method: mode === 'create' ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? 'Erreur' }); return }
    if (mode === 'create') router.push(`/dashboard/cagnottes/${data.id}`)
    else { setMsg({ ok: true, text: 'Modifications enregistrées' }); router.refresh() }
  }

  const input: React.CSSProperties = { width: '100%', padding: '0.625rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.95rem', background: 'var(--background)', color: 'var(--foreground)' }
  const label: React.CSSProperties = { display: 'block', fontWeight: 500, fontSize: '0.85rem', marginBottom: '0.3rem' }
  const set = (k: keyof CagnotteFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div><label style={label}>Titre *</label><input required minLength={3} maxLength={120} value={f.title} onChange={set('title')} style={input} placeholder="Ex : Rénovation de l'école de Boy-Rabé" /></div>
      <div><label style={label}>Description * (expliquez le projet et à quoi servira l&apos;argent)</label><textarea required minLength={20} maxLength={5000} rows={7} value={f.description} onChange={set('description')} style={input} /></div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div><label style={label}>Objectif (F CFA) *</label><input required type="number" min={1000} step={500} value={f.goalAmount} onChange={set('goalAmount')} style={input} /></div>
        <div><label style={label}>Date de fin *</label><input required type="date" value={f.endDate} onChange={set('endDate')} style={input} /></div>
      </div>
      <div><label style={label}>Image (lien, facultatif)</label><input type="url" value={f.imageUrl} onChange={set('imageUrl')} style={input} placeholder="https://…" /></div>
      <div>
        <label style={label}>Liée à un de vos événements (facultatif)</label>
        <select value={f.eventId} onChange={set('eventId')} style={input}>
          <option value="">— Aucun —</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
      </div>
      {mode === 'create' && (
        <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', fontWeight: 700, padding: '0.9rem', border: '2px solid var(--ink)', background: 'var(--paper-light)' }}>
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} style={{ width: 20, height: 20 }} />
          Ouvrir aux dons tout de suite (sinon : brouillon, visible par vous seul)
        </label>
      )}
      {msg && <p style={{ padding: '0.75rem', borderRadius: 'var(--radius)', background: msg.ok ? '#d1fae5' : '#fee2e2', color: msg.ok ? '#065f46' : '#991b1b' }}>{msg.text}</p>}
      <button disabled={busy} style={{ padding: '0.75rem', border: 'none', borderRadius: 'var(--radius)', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>
        {mode === 'create' ? (publish ? 'Créer et ouvrir aux dons' : 'Créer le brouillon') : 'Enregistrer'}
      </button>
    </form>
  )
}
