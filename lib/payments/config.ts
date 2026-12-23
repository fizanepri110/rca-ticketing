/**
 * lib/payments/config.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Mode de fonctionnement des paiements.
 *
 *  - Opérateur configuré (URL + clés présentes)  → vrais appels API
 *  - Sinon, simulateur autorisé                   → faux paiement (tests)
 *  - Sinon                                        → paiement indisponible
 *
 * Le simulateur est toujours actif en développement. En production (Vercel),
 * il ne s'active que si PAYMENT_SIMULATOR=on — à n'utiliser que pendant la
 * phase de test, JAMAIS une fois les ventes réelles ouvertes.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { readSecret } from '@/lib/secrets'

export class PaymentUnavailableError extends Error {
  constructor(operator: string) {
    super(`Le paiement ${operator} n'est pas encore disponible. Réessayez plus tard.`)
    this.name = 'PaymentUnavailableError'
  }
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000').replace(/\/$/, '')
}

export function isSimulatorEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' || process.env.PAYMENT_SIMULATOR === 'on'
}

export function isOrangeConfigured(): boolean {
  return Boolean(process.env.ORANGE_MONEY_API_URL && process.env.ORANGE_MONEY_MERCHANT_KEY)
}

export function isMoovConfigured(): boolean {
  return Boolean(
    process.env.MOOV_MONEY_API_URL &&
    process.env.MOOV_MONEY_MERCHANT_ID &&
    process.env.MOOV_MONEY_API_KEY
  )
}

/** Jeton secret ajouté à l'URL de rappel (webhook) donnée aux opérateurs. */
export function getWebhookToken(): string {
  return readSecret(['WEBHOOK_API_KEY'], 'dev_webhook_token_local_only')
}

/** URL de rappel que l'opérateur appellera après le paiement. */
export function webhookUrl(method: 'orange' | 'moov'): string {
  const token = encodeURIComponent(getWebhookToken())
  return `${appUrl()}/api/payments/webhook?method=${method}&token=${token}`
}

export type OrderKind = 'ticket' | 'contribution'

/** Pages vers lesquelles l'opérateur (ou le simulateur) renvoie le payeur. */
export function orderUrls(kind: OrderKind, orderId: string) {
  const id = encodeURIComponent(orderId)
  if (kind === 'contribution') {
    return {
      returnUrl: `${appUrl()}/cagnottes/merci?c=${id}`,
      cancelUrl: `${appUrl()}/cagnottes/merci?c=${id}`,
      simulatorUrl: `${appUrl()}/dev/payment-simulator?kind=contribution&id=${id}`,
    }
  }
  return {
    returnUrl: `${appUrl()}/tickets/confirmation?ticketId=${id}`,
    cancelUrl: `${appUrl()}/checkout/cancel?ticketId=${id}`,
    simulatorUrl: `${appUrl()}/dev/payment-simulator?kind=ticket&id=${id}`,
  }
}
