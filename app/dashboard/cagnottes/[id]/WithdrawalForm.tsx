'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function WithdrawalForm({ cagnotteId, max }: { cagnotteId: string; max: number }) {
  const router = useRouter()
  const [amount, setAmount] = useState(String(max))
  const [justification, setJustification] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [payoutPhone, setPayoutPhone] = useState('')
  const [payoutMethod, setPayoutMethod] = useState('ORANGE_MONEY')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const res = await fetch(`/api/cagnottes/${cagnotteId}/withdrawals`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: parseInt(amount, 10), justification, proofUrl, payoutPhone, payoutMethod }),
    })
    const data = await res.json().catch(() => ({}))
    setBusy(false)
    if (!res.ok) { setMsg({ ok: false, text: data.error ?? 'Erreur' }); return }
    setMsg({ ok: true, text: 'Demande envoyée à l\'équipe BilletRCA' })
    setJustification(''); setProofUrl('')
    router.refresh()
  }

  const input: React.CSSProperties = { width: '100%', padding: '0.6rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--background)', color: 'var(--foreground)' }
  const label: React.CSSProperties = { display: 'block', fontSize: '0.85rem', fontWeight: 500, marginBottom: '0.3rem' }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div><label style={label}>Montant (max {max.toLocaleString('fr-FR')} F CFA)</label><input type="number" min={1000} max={max} required value={amount} onChange={(e) => setAmount(e.target.value)} style={input} /></div>
        <div>
          <label style={label}>Versement sur</label>
          <select value={payoutMethod} onChange={(e) => setPayoutMethod(e.target.value)} style={input}>
            <option value="ORANGE_MONEY">Orange Money</option>
            <option value="MOOV_MONEY">Moov Money</option>
          </select>
        </div>
      </div>
      <div><label style={label}>Numéro qui recevra l&apos;argent</label><input required type="tel" value={payoutPhone} onChange={(e) => setPayoutPhone(e.target.value)} style={input} placeholder="+236 7X XX XX XX" /></div>
      <div><label style={label}>Justification (affichée publiquement)</label><textarea required minLength={20} maxLength={2000} rows={3} value={justification} onChange={(e) => setJustification(e.target.value)} style={input} placeholder="Ex : Achat de 40 tables-bancs auprès de la menuiserie X (devis joint)" /></div>
      <div><label style={label}>Lien vers un justificatif (devis, facture… facultatif)</label><input type="url" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} style={input} placeholder="https://…" /></div>
      {msg && <p style={{ color: msg.ok ? '#065f46' : '#991b1b' }}>{msg.ok ? '✅' : '❌'} {msg.text}</p>}
      <button disabled={busy} style={{ padding: '0.7rem', border: 'none', borderRadius: 'var(--radius)', background: 'var(--rca-green)', color: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>Envoyer la demande</button>
    </form>
  )
}
