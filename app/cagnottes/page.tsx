import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { CagnotteStatus } from '@prisma/client'
import SiteNav from '@/components/SiteNav'
import ProgressBar from '@/components/ProgressBar'
import { daysLeft, formatXAF, getCollectedMap } from '@/lib/cagnottes'

export const dynamic = 'force-dynamic'

export default async function CagnottesPage() {
  const cagnottes = await prisma.cagnotte.findMany({
    where: {
      status: CagnotteStatus.ACTIVE,
      OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
    },
    include: { organizer: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 60,
  })
  const totals = await getCollectedMap(cagnottes.map((c) => c.id))

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      <SiteNav />
      <main style={{ maxWidth: 1280, margin: '0 auto', padding: '3rem 1rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>Cagnottes solidaires</h1>
        <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem', maxWidth: 680 }}>
          Soutenez des projets sociaux, des associations, des artistes et des événements en Centrafrique.
          Chaque retrait d&apos;argent est justifié et validé par l&apos;équipe BilletRCA.
        </p>

        {cagnottes.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', border: '2px dashed var(--border)', borderRadius: 'var(--radius)', color: 'var(--muted-foreground)' }}>
            <p style={{ fontSize: '3rem' }}>🤝</p>
            <p>Aucune cagnotte en cours pour le moment.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
            {cagnottes.map((c) => {
              const t = totals.get(c.id) ?? { collected: 0, donors: 0 }
              const days = daysLeft(c.endDate)
              return (
                <Link key={c.id} href={`/cagnottes/${c.reference}`} style={{ textDecoration: 'none', color: 'inherit', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', overflow: 'hidden', background: 'var(--card)', display: 'flex', flexDirection: 'column' }}>
                  {c.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.imageUrl} alt="" style={{ width: '100%', height: 170, objectFit: 'cover' }} />
                  ) : (
                    <div style={{ height: 170, background: 'linear-gradient(135deg, #16a34a 0%, #1d4ed8 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem' }}>🤝</div>
                  )}
                  <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', flex: 1 }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{c.title}</h2>
                    <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>par {c.organizer.name}</p>
                    <div style={{ marginTop: 'auto' }}>
                      <ProgressBar collected={t.collected} goal={c.goalAmount} />
                      <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
                        <strong>{formatXAF(t.collected)}</strong>
                        {c.goalAmount ? <span style={{ color: 'var(--muted-foreground)' }}> sur {formatXAF(c.goalAmount)}</span> : null}
                      </p>
                      <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>
                        {t.donors} don{t.donors > 1 ? 's' : ''}{days !== null ? ` · ${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}` : ''}
                      </p>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
