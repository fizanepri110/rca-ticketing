/**
 * Intégration Moov Money RCA
 * Documentation : https://api.moov-africa.biz
 *
 * En production, remplacer les stubs par les vrais appels API.
 */

export interface MoovMoneyInitResponse {
  success: boolean
  transactionId: string
  redirectUrl: string
  message: string
}

const BASE_URL = process.env.MOOV_MONEY_API_URL ?? ''
const MERCHANT_ID = process.env.MOOV_MONEY_MERCHANT_ID ?? ''
const API_KEY = process.env.MOOV_MONEY_API_KEY ?? ''

/**
 * Initialise un paiement Moov Money.
 */
export async function initMoovMoneyPayment(params: {
  orderId: string
  amount: number
  customerPhone: string
  description: string
}): Promise<MoovMoneyInitResponse> {
  const payload = {
    merchantId: MERCHANT_ID,
    orderId: params.orderId,
    amount: params.amount,
    currency: 'XAF',
    phone: params.customerPhone,
    description: params.description,
    callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/payments/webhook?method=moov`,
    returnUrl: `${process.env.NEXT_PUBLIC_APP_URL}/tickets/confirmation?orderId=${params.orderId}`,
  }

  // ── Production ─────────────────────────────────────────────────────────
  if (process.env.NODE_ENV === 'production' && BASE_URL) {
    const res = await fetch(`${BASE_URL}/payment/init`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
        'X-Merchant-Id': MERCHANT_ID,
      },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error(`Moov Money API error: ${res.status}`)
    return res.json() as Promise<MoovMoneyInitResponse>
  }

  // ── Développement (stub) ───────────────────────────────────────────────
  console.log('[Moov Money STUB] initPayment :', payload)
  return {
    success: true,
    transactionId: `MOOV_TXN_${params.orderId}`,
    redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dev/payment-simulator?method=moov&orderId=${params.orderId}`,
    message: 'Paiement initialisé (mode dev)',
  }
}
