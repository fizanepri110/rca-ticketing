import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getSession } from '@/lib/auth'

export const metadata = { title: 'Administration BilletRCA' }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession()
  if (!session || session.role !== 'ADMIN') redirect('/auth/login?next=/admin')

  const nav = [
    { href: '/admin', label: '📊 Vue d\'ensemble' },
    { href: '/admin/organisateurs', label: '🧑‍💼 Demandes organisateurs' },
    { href: '/admin/cagnottes', label: '🤝 Cagnottes' },
    { href: '/admin/retraits', label: '💸 Retraits' },
    { href: '/admin/reglages', label: '⚙️ Commissions' },
  ]
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--muted)' }}>
      <aside style={{ width: 250, background: '#111827', color: '#f9fafb', display: 'flex', flexDirection: 'column', position: 'fixed', top: 0, left: 0, height: '100vh' }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid #374151' }}>
          <Link href="/" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fff', textDecoration: 'none' }}>🎟️ BilletRCA</Link>
          <p style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '0.25rem' }}>Administration</p>
        </div>
        <nav style={{ flex: 1, padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} style={{ padding: '0.6rem 0.8rem', borderRadius: 'var(--radius)', color: '#e5e7eb', textDecoration: 'none', fontSize: '0.875rem' }}>{n.label}</Link>
          ))}
        </nav>
        <div style={{ padding: '1rem', borderTop: '1px solid #374151', fontSize: '0.85rem' }}>
          {session.name}
          <a href="/api/auth/logout" style={{ display: 'block', marginTop: '0.5rem', color: '#f87171', textDecoration: 'none', fontSize: '0.8rem' }}>Déconnexion</a>
        </div>
      </aside>
      <main style={{ marginLeft: 250, flex: 1, padding: '2rem', maxWidth: 1100 }}>{children}</main>
    </div>
  )
}
