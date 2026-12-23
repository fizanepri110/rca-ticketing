import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import ApplicationForm from './ApplicationForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Devenir organisateur' }

export default async function DevenirOrganisateurPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession()
  const { next: rawNext } = await searchParams
  // Seules des pages internes de l'espace organisateur sont acceptées
  const next = rawNext && /^\/dashboard(\/[\w/-]*)?$/.test(rawNext) ? rawNext : '/dashboard'
  const here = `/devenir-organisateur${next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : ''}`
  const user = session ? await prisma.user.findUnique({ where: { id: session.sub }, select: { role: true } }) : null

  let content: React.ReactNode
  if (!session) {
    content = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <p style={{ fontWeight: 700 }}>Il faut d&apos;abord un compte (gratuit, 1 minute) :</p>
        <Link href={`/auth/register?next=${encodeURIComponent(here)}`} className="btn btn-red" style={{ textAlign: 'center' }}>Créer mon compte</Link>
        <Link href={`/auth/login?next=${encodeURIComponent(here)}`} className="btn" style={{ textAlign: 'center' }}>J&apos;ai déjà un compte</Link>
      </div>
    )
  } else if (user?.role === 'ORGANIZER' && session.role === 'ORGANIZER') {
    content = <p>Vous êtes organisateur. <Link href={next} style={{ color: 'var(--rca-red)', fontWeight: 700 }}>Aller à mon espace →</Link></p>
  } else if (user?.role === 'CLIENT' || user?.role === 'ORGANIZER') {
    content = <ApplicationForm next={next} />
  } else {
    content = <p>Votre compte a déjà un rôle particulier (admin ou contrôleur). Créez un autre compte pour organiser.</p>
  }

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main style={{ maxWidth: 680, margin: '0 auto', padding: '3rem 1rem' }}>
        <p className="poster-kicker" style={{ color: 'var(--rca-red)' }}>Rejoindre l&apos;affiche</p>
        <h1 style={{ fontSize: 'clamp(2.6rem, 6vw, 4rem)', borderBottom: '3px solid var(--ink)', paddingBottom: '0.4rem', marginBottom: '1rem' }}>Devenir organisateur</h1>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem', lineHeight: 1.6 }}>
          Les organisateurs peuvent vendre des billets pour leurs événements et lancer des cagnottes
          (projets sociaux, associations, artistes, événements). C&apos;est gratuit et immédiat : vous
          créez votre événement, vous fixez le nombre de billets et le prix, et le public peut acheter tout de suite.
          L&apos;argent collecté vous est reversé, moins la commission de la plateforme.
        </p>
        <div className="sheet ruled tape" style={{ boxShadow: '6px 6px 0 var(--ink)' }}>
          {content}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
