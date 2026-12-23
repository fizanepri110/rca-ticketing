import Link from 'next/link'
import { getSession } from '@/lib/auth'
import BackButton from './BackButton'

/** Barre de navigation publique : s'adapte à l'utilisateur connecté. */
export default async function SiteNav() {
  const session = await getSession()
  const link: React.CSSProperties = {
    color: 'var(--ink)', textDecoration: 'none', fontFamily: 'var(--font-display)',
    textTransform: 'uppercase', fontSize: '1rem', letterSpacing: '0.04em',
  }

  return (
    <header>
      <div className="flag-stripe" />
      <nav style={{ borderBottom: '3px solid var(--ink)', background: 'var(--paper-light)' }}>
        <div className="container-app" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', padding: '0.85rem 1rem' }}>
          <Link href="/" aria-label="BilletRCA, accueil" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, background: 'var(--rca-red)', color: 'var(--rca-yellow)', fontSize: '1.4rem', border: '2px solid var(--ink)', transform: 'rotate(-6deg)' }}>★</span>
            <span style={{ lineHeight: 1 }}>
              <span className="poster-title" style={{ fontSize: '1.7rem', color: 'var(--ink)', display: 'block' }}>Billet<span style={{ color: 'var(--rca-red)' }}>RCA</span></span>
              <span className="poster-kicker" style={{ fontSize: '0.6rem', color: 'var(--muted-foreground)' }}>Billets · Cagnottes · Bangui</span>
            </span>
          </Link>
          <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <Link href="/events" style={link}>Événements</Link>
            <Link href="/cagnottes" style={link}>Cagnottes</Link>
            <Link
              href={session?.role === 'ORGANIZER' ? '/dashboard/events/new' : '/devenir-organisateur?next=/dashboard/events/new'}
              className="btn btn-green" style={{ padding: '0.45rem 1rem', fontSize: '0.95rem' }}
            >
              + Créer un événement
            </Link>
            {session ? (
              <>
                <Link href="/tickets" style={link}>Mes billets</Link>
                {session.role === 'ORGANIZER' && <Link href="/dashboard" style={link}>Mon espace</Link>}
                {session.role === 'CLIENT' && <Link href="/devenir-organisateur?next=/dashboard/cagnottes/new" style={link}>Lancer une cagnotte</Link>}
                {session.role === 'ADMIN' && <Link href="/admin" style={link}>Administration</Link>}
                {(session.role === 'CONTROLLER' || session.role === 'ORGANIZER') && <Link href="/scanner" style={link}>Scanner</Link>}
                <a href="/api/auth/logout" style={{ ...link, color: 'var(--rca-red)' }}>Sortir</a>
              </>
            ) : (
              <Link href="/auth/login" className="btn" style={{ padding: '0.45rem 1rem', fontSize: '0.95rem' }}>Connexion</Link>
            )}
          </div>
        </div>
      </nav>
      <div className="container-app" style={{ padding: '0.75rem 1rem 0' }}>
        <BackButton />
      </div>
    </header>
  )
}
