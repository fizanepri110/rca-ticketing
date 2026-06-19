'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import type { PaymentMethod } from '@/types'

interface Category {
  id: string
  name: string
  price: number
  color: string | null
}

interface EventInfo {
  title: string
  date: string
  location: string
}

export default function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const categoryId = searchParams.get('category') ?? ''

  const [eventId, setEventId] = useState('')
  const [event, setEvent] = useState<EventInfo | null>(null)
  const [category, setCategory] = useState<Category | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('ORANGE_MONEY')
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    params.then(({ id }) => {
      setEventId(id)
      fetch(`/api/events/${id}`)
        .then((r) => r.json())
        .then((data) => {
          setEvent({ title: data.title, date: data.date, location: data.location })
          const cat = data.categories?.find((c: Category) => c.id === categoryId)
          if (cat) setCategory(cat)
        })
    })
  }, [params, categoryId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketCategoryId: categoryId, eventId, method, customerPhone: phone, customerName: name }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erreur lors de l\'initiation du paiement')
      // Redirection vers la page de paiement de l'opérateur
      if (data.payUrl || data.redirectUrl) {
        window.location.href = data.payUrl ?? data.redirectUrl
      } else {
        router.push(`/tickets/confirmation?ticketId=${data.ticketId}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue')
    } finally {
      setLoading(false)
    }
  }

  const paymentMethods: { id: PaymentMethod; label: string; logo: string; color: string }[] = [
    { id: 'ORANGE_MONEY', label: 'Orange Money', logo: '🟠', color: '#FF7900' },
    { id: 'MOOV_MONEY',   label: 'Moov Money',   logo: '🔵', color: '#0066CC' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--muted)' }}>
      <nav style={{ background: 'var(--card)', borderBottom: '1px solid var(--border)', padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/" style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>🎟️ BilletRCA</Link>
        <span style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>Paiement sécurisé 🔒</span>
      </nav>

      <main style={{ maxWidth: 560, margin: '2rem auto', padding: '0 1rem' }}>
        <div style={{ background: 'var(--card)', borderRadius: 'calc(var(--radius) * 2)', border: '1px solid var(--border)', padding: '2rem' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1.5rem' }}>Finaliser votre commande</h1>

          {/* Récapitulatif */}
          {event && category && (
            <div style={{ background: 'var(--muted)', borderRadius: 'var(--radius)', padding: '1rem', marginBottom: '1.5rem' }}>
              <h2 style={{ fontWeight: 600, marginBottom: '0.5rem' }}>📋 Récapitulatif</h2>
              <p style={{ fontWeight: 500 }}>{event.title}</p>
              <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
                {new Date(event.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {event.location}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
                <span>
                  <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: category.color ?? '#6b7280', marginRight: 6 }} />
                  {category.name}
                </span>
                <strong>{category.price.toLocaleString('fr-FR')} XAF</strong>
              </div>
            </div>
          )}

          {error && (
            <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: 'var(--radius)', marginBottom: '1rem', fontSize: '0.875rem' }}>
              ❌ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Infos personnelles */}
            <div>
              <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>Votre nom complet *</label>
              <input
                type="text" value={name} onChange={(e) => setName(e.target.value)} required
                placeholder="Ex: Marie Ndoumba"
                style={{ width: '100%', padding: '0.625rem 0.875rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '1rem', background: 'var(--background)', color: 'var(--foreground)' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>Numéro de téléphone *</label>
              <input
                type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required
                placeholder="+236 75 00 00 00"
                style={{ width: '100%', padding: '0.625rem 0.875rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '1rem', background: 'var(--background)', color: 'var(--foreground)' }}
              />
            </div>

            {/* Méthode de paiement */}
            <div>
              <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.75rem', fontSize: '0.875rem' }}>Moyen de paiement *</label>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                {paymentMethods.map((pm) => (
                  <button
                    key={pm.id} type="button" onClick={() => setMethod(pm.id)}
                    style={{
                      flex: 1, padding: '0.875rem', border: `2px solid ${method === pm.id ? pm.color : 'var(--border)'}`,
                      borderRadius: 'var(--radius)', background: method === pm.id ? `${pm.color}15` : 'var(--background)',
                      cursor: 'pointer', transition: 'all 0.15s', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.375rem',
                    }}
                  >
                    <span style={{ fontSize: '1.75rem' }}>{pm.logo}</span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 500, color: method === pm.id ? pm.color : 'var(--foreground)' }}>{pm.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit" disabled={loading || !category}
              style={{
                width: '100%', padding: '0.875rem', background: 'var(--primary)', color: '#fff',
                border: 'none', borderRadius: 'var(--radius)', fontSize: '1rem', fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1, transition: 'opacity 0.15s',
              }}
            >
              {loading ? '⏳ Traitement en cours…' : `Payer ${category ? category.price.toLocaleString('fr-FR') + ' XAF' : ''}`}
            </button>

            <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
              🔒 Paiement sécurisé. Votre QR code vous sera envoyé par SMS dès confirmation.
            </p>
          </form>
        </div>
      </main>
    </div>
  )
}
