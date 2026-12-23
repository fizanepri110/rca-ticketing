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

  const back = <Link href={`/cagnottes/${info.cagnotte.reference}`} style={{ color: 'var(--primary)' }}>← Retour à la cagnotte « {info.cagnotte.title} »</Link>

  if (info.status === 'SUCCESS') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '4rem' }}>🎉</p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Merci {info.name} !</h1>
        <p>Votre don de <strong>{info.amount.toLocaleString('fr-FR')} F CFA</strong> a bien été reçu.</p>
        {back}
      </div>
    )
  }
  if (info.status === 'PENDING') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <p style={{ fontSize: '3rem' }}>⏳</p>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Paiement en cours de confirmation…</h1>
        <p>Validez le paiement sur votre téléphone si ce n&apos;est pas encore fait. Cette page se met à jour toute seule.</p>
        {back}
      </div>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <p style={{ fontSize: '3rem' }}>😕</p>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Le paiement n&apos;a pas abouti</h1>
      <p>Aucun montant n&apos;a été débité. Vous pouvez réessayer.</p>
      {back}
    </div>
  )
}
