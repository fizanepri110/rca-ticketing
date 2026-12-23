import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'
import CagnotteForm from '../CagnotteForm'

export default async function NewCagnottePage() {
  const session = (await getSession())!
  const events = await prisma.event.findMany({
    where: { organizerId: session.sub, status: { in: ['DRAFT', 'PUBLISHED'] } },
    select: { id: true, title: true },
    orderBy: { date: 'asc' },
  })
  const in30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  return (
    <div style={{ padding: '2rem', maxWidth: 720 }}>
      <h1 style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '0.5rem' }}>Nouvelle cagnotte</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        La cagnotte est créée en brouillon. Vous pourrez la vérifier puis la publier.
      </p>
      <CagnotteForm mode="create" events={events} initial={{ title: '', description: '', goalAmount: '', endDate: in30, imageUrl: '', eventId: '' }} />
    </div>
  )
}
