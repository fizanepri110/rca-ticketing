import { prisma } from '@/lib/prisma'
import AdminAction from '../AdminAction'

export const dynamic = 'force-dynamic'

export default async function AdminApplications() {
  const [pending, done] = await Promise.all([
    prisma.organizerApplication.findMany({ where: { status: 'PENDING' }, include: { user: { select: { name: true, phone: true, email: true, createdAt: true } } }, orderBy: { createdAt: 'asc' } }),
    prisma.organizerApplication.findMany({ where: { status: { not: 'PENDING' } }, include: { user: { select: { name: true } }, reviewedBy: { select: { name: true } } }, orderBy: { reviewedAt: 'desc' }, take: 30 }),
  ])
  const card: React.CSSProperties = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'calc(var(--radius) * 2)', padding: '1.25rem', marginBottom: '1rem' }

  return (
    <>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Demandes organisateurs</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        Une personne acceptée peut vendre des billets et créer des cagnottes. Elle doit se reconnecter pour voir son espace.
      </p>
      {pending.length === 0 && <p style={card}>Aucune demande en attente.</p>}
      {pending.map((a) => (
        <div key={a.id} style={{ ...card, display: 'flex', gap: '1.5rem', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <p style={{ fontWeight: 700 }}>{a.organization}</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)' }}>{a.user.name} · {a.user.phone}{a.user.email ? ` · ${a.user.email}` : ''} · demande du {a.createdAt.toLocaleDateString('fr-FR')}</p>
            <p style={{ marginTop: '0.6rem', whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>{a.motivation}</p>
          </div>
          <AdminAction url={`/api/admin/applications/${a.id}`} actions={[
            { label: '✅ Accepter', color: '#16a34a', body: { decision: 'APPROVED' }, withNote: true },
            { label: '❌ Refuser', color: '#dc2626', body: { decision: 'REJECTED' }, withNote: true },
          ]} />
        </div>
      ))}
      {done.length > 0 && (
        <>
          <h2 style={{ fontWeight: 700, margin: '2rem 0 0.75rem' }}>Historique</h2>
          <table style={{ width: '100%', fontSize: '0.85rem', background: 'var(--card)', borderRadius: 'var(--radius)' }}>
            <tbody>
              {done.map((a) => (
                <tr key={a.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.5rem' }}>{a.organization} ({a.user.name})</td>
                  <td>{a.status === 'APPROVED' ? '✅ Acceptée' : '❌ Refusée'}</td>
                  <td>{a.reviewedBy?.name} · {a.reviewedAt?.toLocaleDateString('fr-FR')}</td>
                  <td>{a.adminNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  )
}
