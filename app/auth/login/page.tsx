'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { safeNext } from '@/lib/safe-next'
import BackButton from '@/components/BackButton'

export default function LoginPage() {
  const router = useRouter()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => setSearch(window.location.search), [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Identifiants incorrects')

      // Retour à la page demandée (?next=), sinon redirection selon le rôle
      const next = safeNext(window.location.search)
      if (next) router.push(next)
      else if (data.user.role === 'ADMIN') router.push('/admin')
      else if (data.user.role === 'ORGANIZER') router.push('/dashboard')
      else if (data.user.role === 'CONTROLLER') router.push('/scanner')
      else router.push('/tickets')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="flag-stripe" />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
      <div style={{ marginBottom: '1rem' }}><BackButton /></div>
      <div className="sheet tape" style={{ padding: '2.5rem 2rem', width: '100%', maxWidth: 420, boxShadow: '8px 8px 0 var(--ink)', transform: 'rotate(-0.5deg)' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <Link href="/" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, background: 'var(--rca-red)', color: 'var(--rca-yellow)', fontSize: '1.3rem', border: '2px solid var(--ink)', transform: 'rotate(-6deg)' }}>★</span>
            <span className="poster-title" style={{ fontSize: '2rem', color: 'var(--ink)' }}>Billet<span style={{ color: 'var(--rca-red)' }}>RCA</span></span>
          </Link>
          <p style={{ color: 'var(--muted-foreground)', marginTop: '0.5rem', fontSize: '0.875rem' }}>Connectez-vous à votre compte</p>
        </div>

        {error && (
          <div style={{ background: 'var(--paper-light)', color: 'var(--rca-red)', border: '2px solid var(--rca-red)', fontWeight: 700, padding: '0.75rem', marginBottom: '1rem', fontSize: '0.875rem', textAlign: 'center' }}>
            ❌ {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>
              Numéro de téléphone
            </label>
            <input
              type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required
              placeholder="75 00 00 00"
              style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '1rem', background: 'var(--background)', color: 'var(--foreground)' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.375rem', fontSize: '0.875rem' }}>
              Mot de passe
            </label>
            <input
              type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
              placeholder="••••••••"
              style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '1rem', background: 'var(--background)', color: 'var(--foreground)' }}
            />
          </div>
          <button
            type="submit" disabled={loading}
            className="btn btn-red" style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}
          >
            {loading ? '⏳ Connexion…' : 'Se connecter'}
          </button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
          Pas encore de compte ?{' '}
          <Link href={`/auth/register${search}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>Créer un compte</Link>
        </p>
      </div>
      </div>
      </div>
    </div>
  )
}
