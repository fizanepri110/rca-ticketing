import Link from 'next/link'

export default function SiteFooter() {
  return (
    <footer style={{ marginTop: '4rem', background: 'var(--ink)', color: 'var(--paper)' }}>
      <div className="flag-stripe" />
      <div className="container-app" style={{ padding: '2.5rem 1rem', display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div>
          <p className="poster-title" style={{ fontSize: '2rem' }}>Billet<span style={{ color: 'var(--rca-yellow)' }}>RCA</span></p>
          <p style={{ fontSize: '0.9rem', opacity: 0.8, marginTop: '0.5rem', maxWidth: 300 }}>
            Les billets des concerts, matchs et spectacles de Centrafrique, et les cagnottes qui font avancer nos quartiers.
          </p>
        </div>
        <div style={{ fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <p className="poster-kicker" style={{ color: 'var(--rca-yellow)' }}>Le site</p>
          <Link href="/events" style={{ textDecoration: 'none' }}>Événements</Link>
          <Link href="/cagnottes" style={{ textDecoration: 'none' }}>Cagnottes</Link>
          <Link href="/devenir-organisateur" style={{ textDecoration: 'none' }}>Devenir organisateur</Link>
        </div>
        <div style={{ fontSize: '0.9rem' }}>
          <p className="poster-kicker" style={{ color: 'var(--rca-yellow)', marginBottom: '0.4rem' }}>Paiement</p>
          <p>Orange Money · Moov Money</p>
          <p style={{ opacity: 0.7, marginTop: '0.4rem' }}>Billets avec QR code signé, vérifiés à l&apos;entrée.</p>
        </div>
      </div>
      <p className="mono" style={{ textAlign: 'center', fontSize: '0.75rem', opacity: 0.6, padding: '0 1rem 1.5rem' }}>
        © {new Date().getFullYear()} BilletRCA · Zo kwe zo
      </p>
    </footer>
  )
}
