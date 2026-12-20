import Link from 'next/link'

export default function CheckoutCancelPage() {
  return (
    <main style={{
      maxWidth: 480, margin: '3rem auto', padding: '2rem', textAlign: 'center',
      background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)',
    }}>
      <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.75rem' }}>Paiement annulé</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem' }}>
        Aucun montant n&apos;a été prélevé. La place réservée sera libérée automatiquement d&apos;ici 15 minutes.
      </p>
      <Link href="/events" style={{
        background: 'var(--primary)', color: '#fff', padding: '0.625rem 1.25rem',
        borderRadius: 'var(--radius)', textDecoration: 'none',
      }}>Retour aux événements</Link>
    </main>
  )
}
