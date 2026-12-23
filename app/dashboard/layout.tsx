import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session || session.role !== 'ORGANIZER') redirect('/auth/login')

  const navItems = [
    { href: '/dashboard', label: '📊 Vue d\'ensemble', exact: true },
    { href: '/dashboard/events', label: '🎭 Mes événements' },
    { href: '/dashboard/cagnottes', label: '🤝 Mes cagnottes' },
    { href: '/dashboard/tickets', label: '🎟️ Billets' },
    { href: '/dashboard/stats', label: '📈 Statistiques' },
    { href: '/dashboard/controllers', label: '🛂 Contrôleurs' },
    { href: '/scanner', label: '📷 Scanner' },
  ]

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--muted)' }}>
      {/* Sidebar */}
      <aside style={{ width: 260, background: 'var(--card)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, height: '100vh', zIndex: 10 }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border)' }}>
          <Link href="/" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)', textDecoration: 'none' }}>
            🎟️ BilletRCA
          </Link>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>Espace Organisateur</p>
        </div>
        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {navItems.map((item) => (
            <Link
              key={item.href} href={item.href}
              style={{ display: 'block', padding: '0.625rem 0.875rem', borderRadius: 'var(--radius)', textDecoration: 'none', color: 'var(--foreground)', fontSize: '0.875rem', fontWeight: 500, transition: 'background 0.15s' }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div style={{ padding: '1rem', borderTop: '1px solid var(--border)' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginBottom: '0.5rem' }}>Connecté en tant que</p>
          <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>{session.name}</p>
          <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{session.phone}</p>
          <a href="/api/auth/logout" style={{ display: 'block', marginTop: '0.75rem', fontSize: '0.75rem', color: '#ef4444', textDecoration: 'none' }}>
            → Déconnexion
          </a>
        </div>
      </aside>

      {/* Contenu principal */}
      <main style={{ flex: 1, marginLeft: 260, padding: '2rem' }}>
        {children}
      </main>
    </div>
  )
}
