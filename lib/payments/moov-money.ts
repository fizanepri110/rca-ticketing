/**
 * Intégration Moov Money RCA
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️ Moov Africa ne publie pas de documentation API ouverte : les URL et champs
 * ci-dessous sont des hypothèses à remplacer par ceux de la documentation
 * fournie avec le contrat marchand, puis à tester avec les clés de test.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  isMoovConfigured, isSimulatorEnabled, orderUrls, webhookUrl, PaymentUnavailableError,
  type OrderKind,
} from './config'
import type { OperatorCheck } from './orange-money'

export interface MoovMoneyInitResponse {
  success: boolean
  transactionId: string
  redirectUrl: string
  message: string
}

function baseUrl() { return process.env.MOOV_MONEY_API_URL ?? '' }
function headers() {
  return {
    'Content-Type': 'application/json',
    'X-API-Key': process.env.MOOV_MONEY_API_KEY ?? '',
    'X-Merchant-Id': process.env.MOOV_MONEY_MERCHANT_ID ?? '',
  }
}

/**
 * Initialise un paiement Moov Money.
 */
export async function initMoovMoneyPayment(params: {
  orderId: string
  amount: number
  customerPhone: string
  description: string
  kind?: OrderKind
}): Promise<MoovMoneyInitResponse> {
  const urls = orderUrls(params.kind ?? 'ticket', params.orderId)
  if (isMoovConfigured()) {
    const res = await fetch(`${baseUrl()}/payment/init`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        merchantId: process.env.MOOV_MONEY_MERCHANT_ID,
        orderId: params.orderId,
        amount: params.amount,
        currency: 'XAF',
        phone: params.customerPhone,
        description: params.description,
        callbackUrl: webhookUrl('moov'),
        returnUrl: urls.returnUrl,
      }),
    })
    if (!res.ok) throw new Error(`Moov Money API error: ${res.status}`)
    return res.json() as Promise<MoovMoneyInitResponse>
  }

  if (!isSimulatorEnabled()) throw new PaymentUnavailableError('Moov Money')

  // ── Simulateur (tests) ────────────────────────────────────────────────
  return {
    success: true,
    transactionId: `SIM_MOOV_${params.orderId}`,
    redirectUrl: `${urls.simulatorUrl}&method=moov`,
    message: 'Paiement simulé',
  }
}

/**
 * Demande à Moov le statut réel d'un paiement (jamais confiance au webhook seul).
 */
export async function checkMoovMoneyStatus(params: {
  transactionId: string
  orderId: string
}): Promise<OperatorCheck> {
  if (!isMoovConfigured()) throw new PaymentUnavailableError('Moov Money')

  const res = await fetch(
    `${baseUrl()}/payment/status/${encodeURIComponent(params.transactionId || params.orderId)}`,
    { headers: headers() }
  )
  if (!res.ok) throw new Error(`Moov Money status error: ${res.status}`)
  const data = await res.json()
  const raw = String(data.status ?? data.transaction_status ?? '').toUpperCase()
  return {
    status: raw === 'SUCCESS' || raw === 'SUCCESSFUL' ? 'SUCCESS'
      : raw === 'FAILED' || raw === 'CANCELLED' ? 'FAILED' : 'PENDING',
    transactionId: data.transactionId ?? data.transaction_id,
    amount: typeof data.amount === 'number' ? data.amount : undefined,
  }
}
