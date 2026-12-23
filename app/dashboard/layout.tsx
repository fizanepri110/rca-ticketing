import BackButton from '@/components/BackButton'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') redirect('/auth/login')

  const navItems = [
    { href: '/dashboard', label: 'Vue d\'ensemble', exact: true },
    { href: '/dashboard/events', label: 'Mes événements' },
    { href: '/dashboard/cagnottes', label: 'Mes cagnottes' },
    { href: '/dashboard/tickets', label: 'Billets' },
    { href: '/dashboard/stats', label: 'Statistiques' },
    { href: '/dashboard/controllers', label: 'Contrôleurs' },
    { href: '/scanner', label: 'Scanner' },
  ]

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Classeur : onglets numérotés */}
      <aside style={{ width: 250, background: 'var(--rca-blue)', color: '#fff', borderRight: '3px solid var(--ink)', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 10 }}>
        <div className="flag-stripe" />
        <div style={{ padding: '1.25rem 1.25rem 1rem', borderBottom: '2px solid rgba(255,255,255,.25)' }}>
          <Link href="/" className="poster-title" style={{ fontSize: '1.8rem', color: '#fff', textDecoration: 'none' }}>
            Billet<span style={{ color: 'var(--rca-yellow)' }}>RCA</span>
          </Link>
          <p className="poster-kicker" style={{ fontSize: '0.65rem', marginTop: '0.3rem', color: 'var(--rca-yellow)' }}>Espace organisateur</p>
        </div>
        <nav style={{ flex: 1, padding: '1rem 0', display: 'flex', flexDirection: 'column' }}>
          {navItems.map((item, i) => (
            <Link key={item.href} href={item.href} style={{ display: 'flex', gap: '0.75rem', alignItems: 'baseline', padding: '0.6rem 1.25rem', textDecoration: 'none', color: '#fff', borderBottom: '1px dashed rgba(255,255,255,.2)' }}>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--rca-yellow)' }}>{String(i + 1).padStart(2, '0')}</span>
              <span className="poster-title" style={{ fontSize: '1.15rem', letterSpacing: '0.03em' }}>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div style={{ padding: '1rem 1.25rem', borderTop: '2px solid rgba(255,255,255,.25)', fontSize: '0.85rem' }}>
          <p style={{ fontWeight: 700 }}>{session.name}</p>
          <p className="mono" style={{ fontSize: '0.75rem', opacity: 0.8 }}>{session.phone}</p>
          <a href="/api/auth/logout" className="mono" style={{ display: 'inline-block', marginTop: '0.6rem', fontSize: '0.8rem', color: 'var(--rca-yellow)', fontWeight: 700 }}>Se déconnecter</a>
        </div>
      </aside>

      <main style={{ flex: 1, marginLeft: 250, padding: '2rem' }}>
        <div style={{ marginBottom: '1rem' }}><BackButton fallback="/dashboard" /></div>
        {children}
      </main>
    </div>
  )
}
