import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import AdminAction from '../AdminAction'
import { formatXAF, getCollectedMap } from '@/lib/cagnottes'
import { CAGNOTTE_STATUS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function AdminCagnottes() {
  const list = await prisma.cagnotte.findMany({ include: { organizer: { select: { name: true, phone: true } } }, orderBy: { createdAt: 'desc' }, take: 200 })
  const totals = await getCollectedMap(list.map((c) => c.id))

  return (
    <>
      <h1 style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '1.5rem' }}>Cagnottes</h1>
      <table style={{ width: '100%', fontSize: '0.85rem', background: 'var(--card)', borderCollapse: 'collapse' }}>
        <thead><tr style={{ textAlign: 'left' }}><th style={{ padding: '0.6rem' }}>Cagnotte</th><th>Organisateur</th><th>Collecté</th><th>Statut</th><th>Action</th></tr></thead>
        <tbody>
          {list.map((c) => {
            const st = CAGNOTTE_STATUS[c.status]
            const t = totals.get(c.id) ?? { collected: 0, donors: 0 }
            return (
              <tr key={c.id} style={{ borderTop: '1px solid var(--border)', verticalAlign: 'top' }}>
                <td style={{ padding: '0.6rem' }}>
                  {c.status === 'ACTIVE' || c.status === 'CLOSED' ? <Link href={`/cagnottes/${c.reference}`} style={{ color: 'var(--primary)' }}>{c.title}</Link> : c.title}
                  <br /><code style={{ fontSize: '0.75rem' }}>{c.reference}</code>
                </td>
                <td>{c.organizer.name}<br /><span style={{ color: 'var(--muted-foreground)' }}>{c.organizer.phone}</span></td>
                <td>{formatXAF(t.collected)}<br /><span style={{ color: 'var(--muted-foreground)' }}>{t.donors} don(s){c.goalAmount ? ` / ${formatXAF(c.goalAmount)}` : ''}</span></td>
                <td><span style={{ padding: '0.15rem 0.5rem', borderRadius: 999, background: st.bg, color: st.color }}>{st.label}</span></td>
                <td>
                  {c.status === 'SUSPENDED' ? (
                    <AdminAction url={`/api/admin/cagnottes/${c.id}`} actions={[{ label: 'Réactiver', color: 'var(--rca-green)', body: { status: 'ACTIVE' } }]} />
                  ) : c.status !== 'CLOSED' ? (
                    <AdminAction url={`/api/admin/cagnottes/${c.id}`} actions={[{ label: 'Suspendre', color: 'var(--rca-red)', body: { status: 'SUSPENDED' }, confirm: 'Suspendre cette cagnotte ? Elle disparaît du site et les retraits sont bloqués.' }]} />
                  ) : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
