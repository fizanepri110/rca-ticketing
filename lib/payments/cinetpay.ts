/**
 * Intégration CinetPay (guichet de paiement en ligne)
 * ─────────────────────────────────────────────────────────────────────────────
 * Documentation : https://docs.cinetpay.com/api/1.0-fr/checkout/initialisation
 *
 * Fonctionnement :
 *  1. On demande à CinetPay un lien de paiement (initCinetPayPayment).
 *  2. Le client paie sur la page CinetPay (Mobile Money ou carte).
 *  3. CinetPay prévient notre webhook ; on ne le croit pas sur parole et on
 *     redemande le statut réel (checkCinetPayStatus).
 *
 * Variables d'environnement :
 *  - CINETPAY_API_KEY   (obligatoire) clé API du compte marchand
 *  - CINETPAY_SITE_ID   (obligatoire) identifiant du site (service)
 *  - CINETPAY_CHANNELS  (facultatif)  ALL | MOBILE_MONEY | CREDIT_CARD | WALLET
 *                                      (par défaut : ALL)
 *  - CINETPAY_API_URL   (facultatif)  par défaut https://api-checkout.cinetpay.com/v2
 * ─────────────────────────────────────────────────────────────────────────────
 */

import {
  isCinetPayConfigured, isSimulatorEnabled, orderUrls, webhookUrl, PaymentUnavailableError,
  type OrderKind,
} from './config'
import type { OperatorCheck } from './orange-money'

export interface CinetPayInitResponse {
  payUrl: string
  /** Référence gardée en base : c'est notre identifiant de commande. */
  operatorRef: string
}

const CHANNELS = ['ALL', 'MOBILE_MONEY', 'CREDIT_CARD', 'WALLET'] as const

function baseUrl() {
  return (process.env.CINETPAY_API_URL ?? 'https://api-checkout.cinetpay.com/v2').replace(/\/$/, '')
}

function channels(): string {
  const c = (process.env.CINETPAY_CHANNELS ?? 'ALL').toUpperCase()
  return (CHANNELS as readonly string[]).includes(c) ? c : 'ALL'
}

/** CinetPay exige, en XAF, un montant multiple de 5. */
export function isValidCinetPayAmount(amount: number): boolean {
  return Number.isInteger(amount) && amount > 0 && amount % 5 === 0
}

/** CinetPay refuse certains caractères dans la description (# / $ _ &). */
export function cleanDescription(text: string): string {
  return text.replace(/[#/$_&]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

/** Sépare « Prénom Nom » pour les champs client exigés par le paiement par carte. */
function splitName(full: string | undefined) {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { name: 'Client', surname: 'BilletRCA' }
  if (parts.length === 1) return { name: parts[0], surname: parts[0] }
  return { name: parts.slice(0, -1).join(' '), surname: parts[parts.length - 1] }
}

/**
 * Demande à CinetPay un lien de paiement.
 * Notre identifiant de commande (billet ou don) sert de transaction_id.
 */
export async function initCinetPayPayment(params: {
  orderId: string
  amount: number
  description: string
  customerPhone?: string
  customerName?: string
  kind?: OrderKind
}): Promise<CinetPayInitResponse> {
  const urls = orderUrls(params.kind ?? 'ticket', params.orderId)

  if (isCinetPayConfigured()) {
    if (!isValidCinetPayAmount(params.amount)) {
      throw new Error(`Montant ${params.amount} refusé par CinetPay (multiple de 5 obligatoire)`)
    }
    const who = splitName(params.customerName)
    const res = await fetch(`${baseUrl()}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apikey: process.env.CINETPAY_API_KEY,
        site_id: process.env.CINETPAY_SITE_ID,
        transaction_id: params.orderId,
        amount: params.amount,
        currency: 'XAF',
        description: cleanDescription(params.description),
        notify_url: webhookUrl('cinetpay'),
        return_url: urls.returnUrl,
        channels: channels(),
        lang: 'fr',
        metadata: params.kind ?? 'ticket',
        // Champs client : obligatoires pour le paiement par carte
        customer_name: who.name,
        customer_surname: who.surname,
        customer_phone_number: params.customerPhone ?? '',
        customer_email: process.env.CINETPAY_CUSTOMER_EMAIL ?? '',
        customer_address: 'Bangui',
        customer_city: 'Bangui',
        customer_country: 'CF',
        customer_state: 'CF',
        customer_zip_code: '00000',
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (String(data.code) !== '201' || !data.data?.payment_url) {
      console.error('[CINETPAY INIT]', res.status, data.code, data.message, data.description)
      throw new Error(`CinetPay a refusé le paiement : ${data.message ?? res.status}`)
    }
    return { payUrl: data.data.payment_url, operatorRef: params.orderId }
  }

  if (!isSimulatorEnabled()) throw new PaymentUnavailableError('CinetPay')

  // ── Simulateur (tests) ────────────────────────────────────────────────
  return { payUrl: `${urls.simulatorUrl}&method=cinetpay`, operatorRef: `SIM_CP_${params.orderId}` }
}

/**
 * Demande à CinetPay le statut réel d'un paiement.
 *  - ACCEPTED → payé
 *  - REFUSED / annulé → échoué
 *  - tout le reste (WAITING_FOR_CUSTOMER…) → encore en attente
 */
export async function checkCinetPayStatus(params: { transactionId: string }): Promise<OperatorCheck> {
  if (!isCinetPayConfigured()) throw new PaymentUnavailableError('CinetPay')

  const res = await fetch(`${baseUrl()}/payment/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      apikey: process.env.CINETPAY_API_KEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: params.transactionId,
    }),
  })
  const data = await res.json().catch(() => ({}))
  return parseCinetPayCheck(data)
}

/** Traduit la réponse de vérification CinetPay (séparé pour les tests). */
export function parseCinetPayCheck(data: any): OperatorCheck {
  const code = String(data?.code ?? '')
  const status = String(data?.data?.status ?? '').toUpperCase()
  const amount = Number.parseInt(String(data?.data?.amount ?? ''), 10)
  const currency = String(data?.data?.currency ?? 'XAF').toUpperCase()

  if (code === '00' && status === 'ACCEPTED') {
    return {
      status: currency === 'XAF' ? 'SUCCESS' : 'FAILED',
      transactionId: data.data.operator_id || data.data.payment_token || undefined,
      amount: Number.isFinite(amount) ? amount : undefined,
    }
  }
  if (status === 'REFUSED' || code === '627' || status === 'CANCELED' || status === 'CANCELLED') {
    return { status: 'FAILED' }
  }
  return { status: 'PENDING' }
}
