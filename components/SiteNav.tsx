import Link from 'next/link'
import { getSession } from '@/lib/auth'

/** Barre de navigation publique : s'adapte à l'utilisateur connecté. */
export default async function SiteNav() {
  const session = await getSession()
  const link = { color: 'var(--foreground)', textDecoration: 'none', fontSize: '0.9rem' }
  const button = {
    background: 'var(--primary)', color: '#fff', padding: '0.5rem 1rem',
    borderRadius: 'var(--radius)', textDecoration: 'none', fontSize: '0.875rem',
  }

  return (
    <nav style={{
      borderBottom: '1px solid var(--border)', padding: '1rem', display: 'flex',
      justifyContent: 'space-between', alignItems: 'center', maxWidth: 1280, margin: '0 auto',
      flexWrap: 'wrap', gap: '0.75rem',
    }}>
      <Link href="/" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>
        🎟️ BilletRCA
      </Link>
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Link href="/events" style={link}>Événements</Link>
        <Link href="/cagnottes" style={link}>Cagnottes</Link>
        {session ? (
          <>
            <Link href="/tickets" style={link}>Mes billets</Link>
            {session.role === 'ORGANIZER' && <Link href="/dashboard" style={link}>Tableau de bord</Link>}
            {session.role === 'CLIENT' && <Link href="/devenir-organisateur" style={link}>Devenir organisateur</Link>}
            {session.role === 'ADMIN' && <Link href="/admin" style={link}>Administration</Link>}
            {(session.role === 'CONTROLLER' || session.role === 'ORGANIZER') && (
              <Link href="/scanner" style={link}>Scanner</Link>
            )}
            <a href="/api/auth/logout" style={{ ...link, color: '#ef4444' }}>Déconnexion</a>
          </>
        ) : (
          <Link href="/auth/login" style={button}>Connexion</Link>
        )}
      </div>
    </nav>
  )
}
