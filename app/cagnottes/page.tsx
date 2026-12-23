import { prisma } from '@/lib/prisma'
import { CagnotteStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import CagnotteCard from '@/components/CagnotteCard'
import { daysLeft, getCollectedMap } from '@/lib/cagnottes'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Cagnottes' }

const TILTS = [-1.1, 0.7, -0.4, 1, -0.8, 0.5]

export default async function CagnottesPage() {
  const cagnottes = await prisma.cagnotte.findMany({
    where: { status: CagnotteStatus.ACTIVE, OR: [{ endDate: null }, { endDate: { gt: new Date() } }] },
    include: { organizer: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 60,
  })
  const totals = await getCollectedMap(cagnottes.map((c) => c.id))

  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main className="container-app" style={{ padding: '2.5rem 1rem 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '2rem', flexWrap: 'wrap', alignItems: 'flex-end', borderBottom: '3px solid var(--ink)', paddingBottom: '0.75rem', marginBottom: '2.5rem' }}>
          <div>
            <p className="poster-kicker" style={{ color: 'var(--rca-green)' }}>Le panneau de la solidarité</p>
            <h1 style={{ fontSize: 'clamp(2.8rem, 7vw, 4.5rem)' }}>Cagnottes</h1>
          </div>
          <p style={{ maxWidth: 440, fontSize: '0.98rem' }}>
            Projets sociaux, associations, artistes, événements. Chaque retrait d&apos;argent est vérifié par l&apos;équipe BilletRCA,
            et sa justification est affichée sur la cagnotte.
          </p>
        </div>

        {cagnottes.length === 0 ? (
          <div style={{ padding: '4rem 1.5rem', textAlign: 'center', border: '2px dashed var(--ink)' }}>
            <span className="stamp" style={{ color: 'var(--rca-green)', fontSize: '1rem' }}>Affichage libre</span>
            <p style={{ marginTop: '1rem', fontSize: '1.1rem' }}>Aucune cagnotte en cours pour le moment.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '2.25rem 2rem', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
            {cagnottes.map((c, i) => {
              const t = totals.get(c.id) ?? { collected: 0, donors: 0 }
              return <CagnotteCard key={c.id} reference={c.reference} title={c.title} organizer={c.organizer.name} imageUrl={c.imageUrl}
                goal={c.goalAmount} collected={t.collected} donors={t.donors} daysLeft={daysLeft(c.endDate)} tilt={TILTS[i % TILTS.length]} />
            })}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
