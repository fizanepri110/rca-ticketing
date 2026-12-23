import { prisma } from '@/lib/prisma'
import AdminAction from '../AdminAction'
import { formatXAF, getTotals } from '@/lib/cagnottes'
import { WITHDRAWAL_STATUS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const METHOD = { ORANGE_MONEY: 'Orange Money', MOOV_MONEY: 'Moov Money', CINETPAY: 'CinetPay' } as Record<string, string>

export default async function AdminWithdrawals() {
  const [open, done] = await Promise.all([
    prisma.cagnotteWithdrawal.findMany({
      where: { status: { in: ['PENDING', 'APPROVED'] } },
      include: { cagnotte: { select: { id: true, title: true, reference: true } }, requester: { select: { name: true, phone: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.cagnotteWithdrawal.findMany({
      where: { status: { in: ['PAID', 'REJECTED'] } },
      include: { cagnotte: { select: { title: true } }, reviewedBy: { select: { name: true } } },
      orderBy: { reviewedAt: 'desc' }, take: 30,
    }),
  ])
  const totals = new Map(await Promise.all([...new Set(open.map((w) => w.cagnotte.id))].map(async (id) => [id, await getTotals(id)] as const)))
  const card: React.CSSProperties = { background: 'var(--card)', border: '2px solid var(--ink)', padding: '1.25rem', marginBottom: '1rem' }

  return (
    <>
      <h1 style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '0.5rem' }}>Retraits</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        1. Vérifiez la justification et <strong>validez</strong>. 2. Versez l&apos;argent depuis le compte marchand. 3. Cliquez sur <strong>Marquer versé</strong> avec la référence du transfert.
      </p>
      {open.length === 0 && <p style={card}>Aucun retrait en cours.</p>}
      {open.map((w) => {
        const t = totals.get(w.cagnotte.id)!
        const ws = WITHDRAWAL_STATUS[w.status]
        return (
          <div key={w.id} style={{ ...card, display: 'flex', gap: '1.5rem', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 280 }}>
              <p><strong style={{ fontSize: '1.15rem' }}>{formatXAF(w.amount)}</strong> <span style={{ marginLeft: '0.5rem', padding: '0.15rem 0.5rem', borderRadius: 999, background: ws.bg, color: ws.color, fontSize: '0.75rem' }}>{ws.label}</span></p>
              <p style={{ fontSize: '0.85rem', color: 'var(--muted-foreground)' }}>
                {w.cagnotte.title} ({w.cagnotte.reference}) · demandé par {w.requester.name} ({w.requester.phone}) le {w.createdAt.toLocaleDateString('fr-FR')}
              </p>
              <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>{w.justification}</p>
              {w.proofUrl && <p style={{ fontSize: '0.85rem' }}><a href={w.proofUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>📎 Voir le justificatif</a></p>}
              <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>À verser sur : <strong>{w.payoutMethod ? METHOD[w.payoutMethod] : '?'} {w.payoutPhone}</strong></p>
              <p style={{ fontSize: '0.8rem', color: 'var(--muted-foreground)' }}>Cagnotte : collecté {formatXAF(t.collected)} · commission {formatXAF(t.fee)} · retraits (dont celui-ci) {formatXAF(t.withdrawn)}</p>
            </div>
            {w.status === 'PENDING' ? (
              <AdminAction url={`/api/admin/withdrawals/${w.id}`} actions={[
                { label: '✅ Valider', color: 'var(--rca-green)', body: { status: 'APPROVED' }, withNote: true },
                { label: '❌ Refuser', color: 'var(--rca-red)', body: { status: 'REJECTED' }, withNote: true },
              ]} />
            ) : (
              <AdminAction url={`/api/admin/withdrawals/${w.id}`} actions={[
                { label: '💸 Marquer versé', color: 'var(--rca-blue)', body: { status: 'PAID' }, withNote: true, confirm: 'Confirmez-vous que l\'argent a bien été envoyé ?' },
                { label: 'Annuler', color: '#6b7280', body: { status: 'REJECTED' }, withNote: true },
              ]} />
            )}
          </div>
        )
      })}
      {done.length > 0 && (
        <>
          <h2 style={{ fontWeight: 700, margin: '2rem 0 0.75rem' }}>Historique</h2>
          <table style={{ width: '100%', fontSize: '0.85rem', background: 'var(--card)' }}>
            <tbody>
              {done.map((w) => (
                <tr key={w.id} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '0.5rem' }}>{w.cagnotte.title}</td>
                  <td>{formatXAF(w.amount)}</td>
                  <td>{WITHDRAWAL_STATUS[w.status].label}</td>
                  <td>{w.reviewedBy?.name} · {w.reviewedAt?.toLocaleDateString('fr-FR')}</td>
                  <td>{w.adminNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  )
}
