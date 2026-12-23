import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import SiteNav from '@/components/SiteNav'
import ApplicationForm from './ApplicationForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Devenir organisateur' }

export default async function DevenirOrganisateurPage() {
  const session = await getSession()
  const last = session
    ? await prisma.organizerApplication.findFirst({ where: { userId: session.sub }, orderBy: { createdAt: 'desc' } })
    : null
  // Le rôle en base peut avoir changé depuis la connexion (demande validée)
  const user = session ? await prisma.user.findUnique({ where: { id: session.sub }, select: { role: true } }) : null

  let content: React.ReactNode
  if (!session) {
    content = (
      <p>
        <Link href="/auth/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>Créez un compte</Link> ou{' '}
        <Link href="/auth/login?next=/devenir-organisateur" style={{ color: 'var(--primary)', fontWeight: 600 }}>connectez-vous</Link> pour envoyer votre demande.
      </p>
    )
  } else if (user?.role === 'ORGANIZER') {
    content = session.role === 'ORGANIZER'
      ? <p>✅ Vous êtes organisateur. <Link href="/dashboard" style={{ color: 'var(--primary)' }}>Aller au tableau de bord →</Link></p>
      : <p>🎉 Votre demande a été acceptée ! <strong>Déconnectez-vous puis reconnectez-vous</strong> pour accéder à votre espace organisateur.</p>
  } else if (user?.role !== 'CLIENT') {
    content = <p>Votre compte a déjà un rôle particulier.</p>
  } else if (last?.status === 'PENDING') {
    content = <p>⏳ Votre demande pour « {last.organization} » est en cours d&apos;examen par notre comité. Nous vous contacterons par téléphone.</p>
  } else {
    content = (
      <>
        {last?.status === 'REJECTED' && (
          <p style={{ marginBottom: '1rem', padding: '0.75rem', background: '#fee2e2', borderRadius: 'var(--radius)', color: '#991b1b' }}>
            Votre précédente demande n&apos;a pas été retenue{last.adminNote ? ` : ${last.adminNote}` : '.'} Vous pouvez en envoyer une nouvelle.
          </p>
        )}
        <ApplicationForm />
      </>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      <SiteNav />
      <main style={{ maxWidth: 680, margin: '0 auto', padding: '3rem 1rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.75rem' }}>Devenir organisateur</h1>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem', lineHeight: 1.6 }}>
          Les organisateurs peuvent vendre des billets pour leurs événements et lancer des cagnottes
          (projets sociaux, associations, artistes, événements). Chaque demande est examinée par le comité BilletRCA.
        </p>
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.5rem' }}>
          {content}
        </div>
      </main>
    </div>
  )
}
