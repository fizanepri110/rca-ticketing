import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import ProgressBar from '@/components/ProgressBar'
import { formatXAF, getCollectedMap } from '@/lib/cagnottes'
import { CAGNOTTE_STATUS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function MyCagnottesPage() {
  const session = (await getSession())!
  const list = await prisma.cagnotte.findMany({ where: { organizerId: session.sub }, orderBy: { createdAt: 'desc' } })
  const totals = await getCollectedMap(list.map((c) => c.id))

  return (
    <div style={{ padding: '2rem', maxWidth: 1000 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>🤝 Mes cagnottes</h1>
        <Link href="/dashboard/cagnottes/new" style={{ padding: '0.6rem 1rem', background: 'var(--primary)', color: 'var(--primary-foreground)', borderRadius: 'var(--radius)', textDecoration: 'none', fontWeight: 600 }}>+ Nouvelle cagnotte</Link>
      </div>
      {list.length === 0 ? (
        <p style={{ color: 'var(--muted-foreground)' }}>Vous n&apos;avez pas encore de cagnotte.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {list.map((c) => {
            const t = totals.get(c.id) ?? { collected: 0, donors: 0 }
            const st = CAGNOTTE_STATUS[c.status]
            return (
              <Link key={c.id} href={`/dashboard/cagnottes/${c.id}`} style={{ display: 'block', padding: '1.25rem', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', textDecoration: 'none', color: 'inherit' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.6rem' }}>
                  <strong>{c.title}</strong>
                  <span style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem', borderRadius: 999, background: st.bg, color: st.color, whiteSpace: 'nowrap' }}>{st.label}</span>
                </div>
                <ProgressBar collected={t.collected} goal={c.goalAmount} />
                <p style={{ fontSize: '0.85rem', marginTop: '0.5rem', color: 'var(--muted-foreground)' }}>
                  {formatXAF(t.collected)}{c.goalAmount ? ` / ${formatXAF(c.goalAmount)}` : ''} · {t.donors} don(s) · {c.reference}
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
