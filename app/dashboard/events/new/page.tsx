'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Category {
  name: string
  description: string
  price: string
  totalSeats: string
  color: string
}

const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Standard', description: 'Accès général', price: '5000', totalSeats: '100', color: '#6B7280' },
  { name: 'VIP', description: 'Accès zone VIP', price: '15000', totalSeats: '50', color: '#F59E0B' },
]

export default function NewEventPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES)
  const [publish, setPublish] = useState(true)

  const [form, setForm] = useState({
    title: '', description: '', date: '', endDate: '', location: '', imageUrl: '',
  })

  function updateCategory(index: number, field: keyof Category, value: string) {
    setCategories((prev) => prev.map((c, i) => i === index ? { ...c, [field]: value } : c))
  }

  function addCategory() {
    setCategories((prev) => [...prev, { name: 'VVIP', description: '', price: '50000', totalSeats: '20', color: '#8B5CF6' }])
  }

  function removeCategory(index: number) {
    setCategories((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          // L'heure saisie est celle de Bangui (UTC+1)
          date: form.date ? `${form.date}:00+01:00` : form.date,
          endDate: form.endDate ? `${form.endDate}:00+01:00` : undefined,
          publish,
          categories: categories.map((c) => ({
            ...c,
            price: parseInt(c.price),
            totalSeats: parseInt(c.totalSeats),
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erreur lors de la création')
      router.push(`/dashboard/events/${data.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '0.625rem 0.875rem', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', fontSize: '0.9rem', background: 'var(--background)', color: 'var(--foreground)',
  }
  const labelStyle: React.CSSProperties = { display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800 }}>Créer un événement</h1>
        <p style={{ color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>Remplissez les informations de votre événement</p>
      </div>

      {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '0.75rem', borderRadius: 'var(--radius)', marginBottom: '1rem', fontSize: '0.875rem' }}>❌ {error}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Infos générales */}
        <div style={{ background: 'var(--card)', border: '2px solid var(--ink)', padding: '1.5rem' }}>
          <h2 style={{ fontWeight: 600, marginBottom: '1rem' }}>Informations générales</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div><label style={labelStyle}>Titre de l&apos;événement *</label><input style={inputStyle} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex: Gala de Bangui 2025" /></div>
            <div><label style={labelStyle}>Description *</label><textarea style={{ ...inputStyle, minHeight: 100, resize: 'vertical' }} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Décrivez votre événement…" /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div><label style={labelStyle}>Date de début *</label><input style={inputStyle} type="datetime-local" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
              <div><label style={labelStyle}>Date de fin</label><input style={inputStyle} type="datetime-local" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>
            <div><label style={labelStyle}>Lieu *</label><input style={inputStyle} required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Ex: Palais des Congrès, Bangui" /></div>
            <div><label style={labelStyle}>URL de l&apos;image de couverture</label><input style={inputStyle} type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://…" /></div>
          </div>
        </div>

        {/* Catégories de billets */}
        <div style={{ background: 'var(--card)', border: '2px solid var(--ink)', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontWeight: 600 }}>Catégories de billets</h2>
            <button type="button" onClick={addCategory} style={{ background: 'var(--secondary)', border: 'none', padding: '0.375rem 0.875rem', borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: '0.875rem' }}>
              + Ajouter
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {categories.map((cat, i) => (
              <div key={i} style={{ border: `2px solid ${cat.color}`, borderRadius: 'var(--radius)', padding: '1rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}>
                  <div><label style={labelStyle}>Nom *</label><input style={inputStyle} required value={cat.name} onChange={(e) => updateCategory(i, 'name', e.target.value)} /></div>
                  <div><label style={labelStyle}>Prix (XAF) *</label><input style={inputStyle} type="number" required min={0} value={cat.price} onChange={(e) => updateCategory(i, 'price', e.target.value)} /></div>
                  <div><label style={labelStyle}>Places *</label><input style={inputStyle} type="number" required min={1} value={cat.totalSeats} onChange={(e) => updateCategory(i, 'totalSeats', e.target.value)} /></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', paddingBottom: '0.1rem' }}>
                    <input type="color" value={cat.color} onChange={(e) => updateCategory(i, 'color', e.target.value)} style={{ width: 36, height: 36, border: 'none', borderRadius: 4, cursor: 'pointer', padding: 2 }} />
                    {categories.length > 1 && (
                      <button type="button" onClick={() => removeCategory(i)} style={{ background: '#fee2e2', color: '#991b1b', border: 'none', padding: '0.375rem 0.625rem', borderRadius: 'var(--radius)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                    )}
                  </div>
                </div>
                <div style={{ marginTop: '0.75rem' }}>
                  <label style={labelStyle}>Description</label>
                  <input style={inputStyle} value={cat.description} onChange={(e) => updateCategory(i, 'description', e.target.value)} placeholder="Avantages inclus…" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', fontWeight: 700, padding: '0.9rem', border: '2px solid var(--ink)', background: 'var(--paper-light)' }}>
          <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} style={{ width: 20, height: 20 }} />
          Mettre en vente tout de suite (sinon : brouillon, visible par vous seul)
        </label>

        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={() => router.back()} style={{ padding: '0.75rem 1.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', background: 'var(--card)', cursor: 'pointer', fontWeight: 500 }}>
            Annuler
          </button>
          <button type="submit" disabled={loading} style={{ padding: '0.75rem 1.5rem', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: 'var(--radius)', cursor: loading ? 'not-allowed' : 'pointer', fontWeight: 600, opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Création…' : publish ? 'Créer et mettre en vente' : 'Créer le brouillon'}
          </button>
        </div>
      </form>
    </div>
  )
}
