'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CagnotteActions({ cagnotteId, status }: { cagnotteId: string; status: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function setStatus(next: string, okText: string) {
    if (next === 'CLOSED' && !confirm('Clôturer définitivement la cagnotte ? Les dons seront fermés.')) return
    setBusy(true); setMsg(null)
    const res = await fetch(`/api/cagnottes/${cagnotteId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? 'Erreur' }); return }
    setMsg({ ok: true, text: okText }); router.refresh()
  }

  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem', marginBottom: '1.5rem' }
  const btn = (bg: string): React.CSSProperties => ({ padding: '0.6rem 1rem', border: 'none', borderRadius: 'var(--radius)', background: bg, color: '#fff', fontWeight: 600, cursor: busy ? 'wait' : 'pointer', marginRight: '0.5rem' })

  return (
    <section style={card}>
      {msg && <p style={{ marginBottom: '0.75rem', color: msg.ok ? '#065f46' : '#991b1b' }}>{msg.ok ? '✅' : '❌'} {msg.text}</p>}
      {status === 'DRAFT' && (<>
        <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>Brouillon : personne ne voit cette cagnotte.</p>
        <button disabled={busy} style={btn('#16a34a')} onClick={() => setStatus('ACTIVE', 'Cagnotte publiée, les dons sont ouverts')}>🚀 Publier et ouvrir les dons</button>
      </>)}
      {status === 'ACTIVE' && (<>
        <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>La cagnotte est en ligne et accepte les dons.</p>
        <button disabled={busy} style={btn('#6b7280')} onClick={() => setStatus('DRAFT', 'Cagnotte repassée en brouillon')}>Masquer (brouillon)</button>
        <button disabled={busy} style={btn('#4338ca')} onClick={() => setStatus('CLOSED', 'Cagnotte clôturée')}>Clôturer</button>
      </>)}
      {status === 'CLOSED' && <p style={{ fontSize: '0.9rem' }}>Cagnotte clôturée : plus de dons. Vous pouvez encore demander le retrait du solde.</p>}
      {status === 'SUSPENDED' && <p style={{ fontSize: '0.9rem', color: '#991b1b' }}>Cagnotte suspendue par l&apos;équipe BilletRCA. Contactez-nous.</p>}
    </section>
  )
}
