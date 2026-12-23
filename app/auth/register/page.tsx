'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { safeNext } from '@/lib/safe-next'
import BackButton from '@/components/BackButton'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ phone: '', name: '', email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erreur lors de l\'inscription')
      router.push(safeNext(window.location.search) ?? '/')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inattendue')
    } finally {
      setLoading(false)
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '0.75rem', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', fontSize: '1rem',
    background: 'var(--background)', color: 'var(--foreground)',
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="flag-stripe" />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: 460 }}>
      <div style={{ marginBottom: '1rem' }}><BackButton /></div>
      <div className="sheet tape" style={{ padding: '2.5rem 2rem', width: '100%', maxWidth: 460, boxShadow: '8px 8px 0 var(--ink)', transform: 'rotate(-0.5deg)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, background: 'var(--rca-red)', color: 'var(--rca-yellow)', fontSize: '1.3rem', border: '2px solid var(--ink)', transform: 'rotate(-6deg)' }}>★</span>
            <span className="poster-title" style={{ fontSize: '2rem', color: 'var(--ink)' }}>Billet<span style={{ color: 'var(--rca-red)' }}>RCA</span></span>
          </Link>
          <p style={{ color: 'var(--muted-foreground)', marginTop: '0.5rem', fontSize: '0.875rem' }}>Créer votre compte</p>
        </div>

        {error && (
          <div style={{ background: 'var(--paper-light)', color: 'var(--rca-red)', border: '2px solid var(--rca-red)', fontWeight: 700, padding: '0.75rem', marginBottom: '1rem', fontSize: '0.875rem' }}>
            ❌ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>Nom complet *</label>
            <input style={inputStyle} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Marie Ndoumba" />
          </div>
          <div>
            <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>Téléphone *</label>
            <input style={inputStyle} type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="75 00 00 00" />
            <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: '0.3rem' }}>Votre numéro sert à vous connecter. Les espaces ne comptent pas.</p>
          </div>
          <div>
            <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>Mot de passe *</label>
            <input style={inputStyle} type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} className="btn btn-red" style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}>
            {loading ? '⏳ Création du compte…' : 'Créer mon compte'}
          </button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
          Déjà un compte ?{' '}
          <Link href="/auth/login" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Se connecter</Link>
        </p>
      </div>
      </div>
      </div>
    </div>
  )
}
