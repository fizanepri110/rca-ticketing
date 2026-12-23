import { getSettings } from '@/lib/platform'
import SettingsForm from './SettingsForm'

export const dynamic = 'force-dynamic'

export default async function AdminSettings() {
  const s = await getSettings()
  return (
    <>
      <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.5rem' }}>Commissions BilletRCA</h1>
      <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem', fontSize: '0.9rem', maxWidth: 640 }}>
        Pourcentage prélevé par la plateforme. Sur les dons, la commission est retirée du montant que l&apos;organisateur peut retirer.
        Sur les billets, elle est affichée dans les statistiques de l&apos;organisateur. Un changement s&apos;applique immédiatement.
      </p>
      <SettingsForm ticketPercent={s.ticketFeeBps / 100} cagnottePercent={s.cagnotteFeeBps / 100} />
    </>
  )
}
