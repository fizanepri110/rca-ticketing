import { notFound } from 'next/navigation'
import { isSimulatorEnabled } from '@/lib/payments/config'
import Simulator from './Simulator'

export const dynamic = 'force-dynamic'

/** Page de TEST : remplace la page de paiement de l'opérateur. */
export default function PaymentSimulatorPage() {
  if (!isSimulatorEnabled()) notFound()
  return <Simulator />
}
