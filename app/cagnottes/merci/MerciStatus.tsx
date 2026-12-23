'use client'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'

interface Info { status: string; amount: number; name: string; cagnotte: { title: string; reference: string } }

export default function MerciStatus() {
  const id = useSearchParams().get('c')
  const [info, setInfo] = useState<Info | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) { setError('Lien invalide'); return }
    let stop = false
    let tries = 0
    async function poll() {
      try {
        const res = await fetch(`/api/contributions/${id}`, { cache: 'no-store' })
        if (!res.ok) { setError('Don introuvable'); return }
        const data: Info = await res.json()
        if (stop) return
        setInfo(data)
        // On attend la confirmation de l'opérateur (jusqu'à ~2 minutes)
        if (data.status === 'PENDING' && tries++ < 40) setTimeout(poll, 3000)
      } catch {
        if (!stop) setTimeout(poll, 5000)
      }
    }
    poll()
    return () => { stop = true }
  }, [id])

  if (error) return <p>{error}</p>
  if (!info) return <p>Vérification de votre paiement…</p>

  const back = (
    <Link href={`/cagnottes/${info.cagnotte.reference}`} className="btn" style={{ alignSelf: 'center', marginTop: '0.5rem' }}>
      Retour à la cagnotte
    </Link>
  )
  const sheet = (stamp: string, color: string, title: string, body: React.ReactNode) => (
    <div className="sheet tape" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '2.5rem 1.5rem', boxShadow: '6px 6px 0 var(--ink)' }}>
      <span className="stamp" style={{ alignSelf: 'center', color, fontSize: '1.3rem' }}>{stamp}</span>
      <h1 style={{ fontSize: '2.6rem' }}>{title}</h1>
      <div style={{ fontSize: '1.05rem' }}>{body}</div>
      <p className="mono" style={{ fontSize: '0.8rem' }}>{info.cagnotte.title} · {info.cagnotte.reference}</p>
      {back}
    </div>
  )

  if (info.status === 'SUCCESS') {
    return sheet('Reçu', 'var(--rca-green)', `Merci ${info.name} !`,
      <p>Votre don de <strong>{info.amount.toLocaleString('fr-FR')} F CFA</strong> est bien arrivé. Il apparaît maintenant dans le livre des dons.</p>)
  }
  if (info.status === 'PENDING') {
    return sheet('En attente', 'var(--rca-blue)', 'On attend la confirmation',
      <p>Validez le paiement sur votre téléphone si ce n&apos;est pas encore fait. Cette page se met à jour toute seule.</p>)
  }
  return sheet('Annulé', 'var(--rca-red)', 'Le paiement n\'a pas abouti',
    <p>Aucun montant n&apos;a été débité. Vous pouvez réessayer.</p>)
}
