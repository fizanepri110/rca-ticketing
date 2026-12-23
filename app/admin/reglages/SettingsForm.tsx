'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function SettingsForm({ ticketPercent, cagnottePercent }: { ticketPercent: number; cagnottePercent: number }) {
  const router = useRouter()
  const [t, setT] = useState(String(ticketPercent))
  const [c, setC] = useState(String(cagnottePercent))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const res = await fetch('/api/admin/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketFeePercent: parseFloat(t.replace(',', '.')), cagnotteFeePercent: parseFloat(c.replace(',', '.')) }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? 'Erreur' }); return }
    setMsg({ ok: true, text: 'Commissions enregistrées' }); router.refresh()
  }

  const input: React.CSSProperties = { width: 120, padding: '0.55rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginRight: '0.4rem' }
  return (
    <form onSubmit={submit} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', maxWidth: 480, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <label>Commission sur les billets<br /><input inputMode="decimal" required value={t} onChange={(e) => setT(e.target.value)} style={input} />%</label>
      <label>Commission sur les dons (cagnottes)<br /><input inputMode="decimal" required value={c} onChange={(e) => setC(e.target.value)} style={input} />%</label>
      {msg && <p style={{ color: msg.ok ? '#065f46' : '#991b1b' }}>{msg.ok ? '✅' : '❌'} {msg.text}</p>}
      <button disabled={busy} style={{ padding: '0.7rem', border: 'none', borderRadius: 'var(--radius)', background: '#111827', color: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>Enregistrer</button>
    </form>
  )
}
