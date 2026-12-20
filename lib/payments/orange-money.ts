/**
 * Intégration Orange Money RCA (Web Payment)
 * ─────────────────────────────────────────────────────────────────────────────
 * ⚠️ Les noms de champs et d'URL suivent l'API « Orange Money Web Payment »
 * publique. Ils DOIVENT être vérifiés avec la documentation fournie par Orange
 * RCA lors de l'ouverture du compte marchand, puis testés avec les clés de test.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  appUrl, isOrangeConfigured, isSimulatorEnabled, webhookUrl, PaymentUnavailableError,
} from './config'

export interface OrangeMoneyInitResponse {
  status: 'SUCCESS' | 'FAILED'
  message: string
  payToken: string
  payUrl: string
  notifToken: string
}

export type OperatorStatus = 'SUCCESS' | 'FAILED' | 'PENDING'

export interface OperatorCheck {
  status: OperatorStatus
  transactionId?: string
  amount?: number
}

function baseUrl() { return process.env.ORANGE_MONEY_API_URL ?? '' }
function merchantKey() { return process.env.ORANGE_MONEY_MERCHANT_KEY ?? '' }

/**
 * Initialise un paiement Orange Money et retourne l'URL de paiement.
 */
export async function initOrangeMoneyPayment(params: {
  orderId: string
  amount: number
  customerPhone: string
  reference: string
}): Promise<OrangeMoneyInitResponse> {
  if (isOrangeConfigured()) {
    const res = await fetch(`${baseUrl()}/webpayment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${merchantKey()}` },
      body: JSON.stringify({
        merchant_key: merchantKey(),
        currency: 'XAF',
        order_id: params.orderId,
        amount: params.amount,
        return_url: `${appUrl()}/tickets/confirmation?ticketId=${params.orderId}`,
        cancel_url: `${appUrl()}/checkout/cancel?ticketId=${params.orderId}`,
        notif_url: webhookUrl('orange'),
        lang: 'fr',
        reference: params.reference,
      }),
    })
    if (!res.ok) throw new Error(`Orange Money API error: ${res.status}`)
    const data = await res.json()
    return {
      status: 'SUCCESS',
      message: data.message ?? '',
      payToken: data.pay_token ?? data.payToken,
      payUrl: data.payment_url ?? data.payUrl,
      notifToken: data.notif_token ?? data.notifToken,
    }
  }

  if (!isSimulatorEnabled()) throw new PaymentUnavailableError('Orange Money')

  // ── Simulateur (tests) ────────────────────────────────────────────────
  return {
    status: 'SUCCESS',
    message: 'Paiement simulé',
    payToken: `SIM_OM_${params.orderId}`,
    payUrl: `${appUrl()}/dev/payment-simulator?method=orange&ticketId=${params.orderId}`,
    notifToken: `SIM_NOTIF_${params.orderId}`,
  }
}

/**
 * Demande à Orange le statut réel d'un paiement.
 * Le webhook n'est JAMAIS cru sur parole : on revérifie toujours ici.
 */
export async function checkOrangeMoneyStatus(params: {
  payToken: string
  orderId: string
  amount: number
}): Promise<OperatorCheck> {
  if (!isOrangeConfigured()) throw new PaymentUnavailableError('Orange Money')

  const res = await fetch(`${baseUrl()}/transactionstatus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${merchantKey()}` },
    body: JSON.stringify({ order_id: params.orderId, amount: params.amount, pay_token: params.payToken }),
  })
  if (!res.ok) throw new Error(`Orange Money status error: ${res.status}`)
  const data = await res.json()
  const raw = String(data.status ?? '').toUpperCase()
  return {
    status: raw === 'SUCCESS' ? 'SUCCESS' : raw === 'FAILED' || raw === 'EXPIRED' ? 'FAILED' : 'PENDING',
    transactionId: data.txnid,
    amount: typeof data.amount === 'number' ? data.amount : undefined,
  }
}
