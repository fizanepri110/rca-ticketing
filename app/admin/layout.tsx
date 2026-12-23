import BackButton from '@/components/BackButton'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'

export const metadata = { title: 'Administration BilletRCA' }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') redirect('/auth/login?next=/admin')

  const nav = [
    { href: '/admin', label: 'Vue d\'ensemble' },
    { href: '/admin/organisateurs', label: 'Demandes organisateurs' },
    { href: '/admin/cagnottes', label: 'Cagnottes' },
    { href: '/admin/retraits', label: 'Retraits' },
    { href: '/admin/reglages', label: 'Commissions' },
  ]
  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside style={{ width: 250, background: 'var(--ink)', color: 'var(--paper)', borderRight: '3px solid var(--rca-red)', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, height: '100vh' }}>
        <div className="flag-stripe" />
        <div style={{ padding: '1.25rem', borderBottom: '1px solid #3a342b' }}>
          <Link href="/" className="poster-title" style={{ fontSize: '1.8rem', color: '#fff', textDecoration: 'none' }}>Billet<span style={{ color: 'var(--rca-red)' }}>RCA</span></Link>
          <p><span className="stamp" style={{ color: 'var(--rca-yellow)', marginTop: '0.5rem', fontSize: '0.65rem', mixBlendMode: 'normal' }}>Administration</span></p>
        </div>
        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {nav.map((n, i) => (
            <Link key={n.href} href={n.href} style={{ display: 'flex', gap: '0.7rem', alignItems: 'baseline', padding: '0.55rem 0.6rem', color: 'var(--paper)', textDecoration: 'none', borderBottom: '1px dashed #3a342b' }}>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--rca-yellow)' }}>{String(i + 1).padStart(2, '0')}</span>
              <span className="poster-title" style={{ fontSize: '1.1rem', letterSpacing: '0.03em' }}>{n.label}</span>
            </Link>
          ))}
        </nav>
        <div style={{ padding: '1rem', borderTop: '1px solid #3a342b', fontSize: '0.85rem' }}>
          {session.name}
          <a href="/api/auth/logout" style={{ display: 'block', marginTop: '0.5rem', color: '#f87171', textDecoration: 'none', fontSize: '0.8rem' }}>Déconnexion</a>
        </div>
      </aside>
      <main style={{ marginLeft: 250, flex: 1, padding: '2rem', maxWidth: 1100 }}>
        <div style={{ marginBottom: '1rem' }}><BackButton fallback="/admin" /></div>
        {children}
      </main>
    </div>
  )
}
