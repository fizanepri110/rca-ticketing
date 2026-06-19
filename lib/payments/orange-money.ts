/**
 * Intégration Orange Money RCA
 * Documentation officielle : https://developer.orange.com/apis/orange-money-webpay-rca
 *
 * En production, remplacer les stubs par les vrais appels API.
 */

export interface OrangeMoneyInitPayload {
  merchantKey: string
  currency: 'XAF'
  orderId: string
  amount: number
  returnUrl: string
  cancelUrl: string
  notifUrl: string
  lang: 'fr'
  reference: string
}

export interface OrangeMoneyInitResponse {
  status: 'SUCCESS' | 'FAILED'
  message: string
  payToken: string
  payUrl: string
  notifToken: string
}

export interface OrangeMoneyWebhookPayload {
  status: 'SUCCESS' | 'FAILED' | 'CANCELLED'
  txnid: string
  txnmode: string
  inittxnmessage: string
  inittxnstatus: string
  confirmtxnstatus: string
  confirmtxnmessage: string
  amount: number
  currency: string
  paytoken: string
  orderId: string
}

const BASE_URL = process.env.ORANGE_MONEY_API_URL ?? ''
const MERCHANT_KEY = process.env.ORANGE_MONEY_MERCHANT_KEY ?? ''
const RETURN_URL = process.env.ORANGE_MONEY_RETURN_URL ?? ''

/**
 * Initialise un paiement Orange Money et retourne l'URL de paiement.
 */
export async function initOrangeMoneyPayment(params: {
  orderId: string
  amount: number
  customerPhone: string
  reference: string
}): Promise<OrangeMoneyInitResponse> {
  const payload: OrangeMoneyInitPayload = {
    merchantKey: MERCHANT_KEY,
    currency: 'XAF',
    orderId: params.orderId,
    amount: params.amount,
    returnUrl: `${RETURN_URL}?method=orange&orderId=${params.orderId}`,
    cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL}/checkout/cancel`,
    notifUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/webhook`,
    lang: 'fr',
    reference: params.reference,
  }

  // ── Production ─────────────────────────────────────────────────────────
  if (process.env.NODE_ENV === 'production' && BASE_URL) {
    const res = await fetch(`${BASE_URL}/webpayment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${MERCHANT_KEY}` },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error(`Orange Money API error: ${res.status}`)
    return res.json() as Promise<OrangeMoneyInitResponse>
  }

  // ── Développement (stub) ───────────────────────────────────────────────
  console.log('[Orange Money STUB] initPayment :', payload)
  return {
    status: 'SUCCESS',
    message: 'Paiement initialisé (mode dev)',
    payToken: `OM_TOKEN_${params.orderId}`,
    payUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dev/payment-simulator?method=orange&orderId=${params.orderId}`,
    notifToken: `NOTIF_${params.orderId}`,
  }
}

/**
 * Vérifie le statut d'un paiement Orange Money via son payToken.
 */
export async function checkOrangeMoneyStatus(payToken: string): Promise<{ status: string; txnid?: string }> {
  if (process.env.NODE_ENV === 'production' && BASE_URL) {
    const res = await fetch(`${BASE_URL}/paymentstatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${MERCHANT_KEY}` },
      body: JSON.stringify({ payToken }),
    })
    return res.json()
  }
  return { status: 'SUCCESS', txnid: `TXN_${Date.now()}` }
}
