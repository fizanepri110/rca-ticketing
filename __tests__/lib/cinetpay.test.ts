/**
 * lib/payments/cinetpay — lancement et vérification des paiements CinetPay.
 */
import {
  cleanDescription, initCinetPayPayment, isValidCinetPayAmount, parseCinetPayCheck,
} from '@/lib/payments/cinetpay'

const realFetch = global.fetch
afterEach(() => {
  global.fetch = realFetch
  delete process.env.CINETPAY_API_KEY
  delete process.env.CINETPAY_SITE_ID
})

describe('montant et description', () => {
  it('exige un multiple de 5', () => {
    expect(isValidCinetPayAmount(1000)).toBe(true)
    expect(isValidCinetPayAmount(2505)).toBe(true)
    expect(isValidCinetPayAmount(1001)).toBe(false)
    expect(isValidCinetPayAmount(0)).toBe(false)
  })
  it('retire les caractères refusés par CinetPay', () => {
    expect(cleanDescription('Don CAG-AB12 #1 / école & co_$')).toBe('Don CAG-AB12 1 école co')
  })
})

describe('vérification du statut', () => {
  it('ACCEPTED = payé, avec le montant', () => {
    expect(parseCinetPayCheck({ code: '00', data: { status: 'ACCEPTED', amount: '5000', currency: 'XAF', operator_id: 'OP1' } }))
      .toEqual({ status: 'SUCCESS', amount: 5000, transactionId: 'OP1' })
  })
  it('REFUSED ou annulé = échec', () => {
    expect(parseCinetPayCheck({ code: '600', data: { status: 'REFUSED' } }).status).toBe('FAILED')
    expect(parseCinetPayCheck({ code: '627', message: 'TRANSACTION_CANCEL' }).status).toBe('FAILED')
  })
  it('en attente du client = toujours en attente (pas un échec)', () => {
    expect(parseCinetPayCheck({ code: '662', data: { status: 'WAITING_FOR_CUSTOMER' } }).status).toBe('PENDING')
    expect(parseCinetPayCheck({}).status).toBe('PENDING')
  })
  it('refuse une autre devise que le XAF', () => {
    expect(parseCinetPayCheck({ code: '00', data: { status: 'ACCEPTED', amount: '5000', currency: 'EUR' } }).status).toBe('FAILED')
  })
})

describe('lancement du paiement', () => {
  it('envoie la bonne demande et renvoie le lien CinetPay', async () => {
    process.env.CINETPAY_API_KEY = 'key'
    process.env.CINETPAY_SITE_ID = '123'
    const fetchMock = jest.fn(async () => ({
      status: 200,
      json: async () => ({ code: '201', data: { payment_url: 'https://checkout.cinetpay.com/payment/abc', payment_token: 'tok' } }),
    }))
    global.fetch = fetchMock as unknown as typeof fetch

    const r = await initCinetPayPayment({ orderId: 'ord1', amount: 2000, description: 'Billet VIP', customerName: 'Jean Ngaba', kind: 'ticket' })
    expect(r).toEqual({ payUrl: 'https://checkout.cinetpay.com/payment/abc', operatorRef: 'ord1' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api-checkout.cinetpay.com/v2/payment')
    const body = JSON.parse(String(init.body))
    expect(body).toMatchObject({
      apikey: 'key', site_id: '123', transaction_id: 'ord1', amount: 2000, currency: 'XAF',
      channels: 'ALL', customer_name: 'Jean', customer_surname: 'Ngaba',
    })
    expect(body.notify_url).toContain('/api/payments/webhook?method=cinetpay&token=')
    expect(body.return_url).toContain('/tickets/confirmation?ticketId=ord1')
  })

  it('signale une erreur si CinetPay refuse', async () => {
    process.env.CINETPAY_API_KEY = 'key'
    process.env.CINETPAY_SITE_ID = '123'
    global.fetch = jest.fn(async () => ({ status: 200, json: async () => ({ code: '608', message: 'MINIMUM_REQUIRED_FIELDS' }) })) as unknown as typeof fetch
    await expect(initCinetPayPayment({ orderId: 'o', amount: 1000, description: 'x' })).rejects.toThrow('MINIMUM_REQUIRED_FIELDS')
  })

  it('sans clés, utilise le simulateur en test', async () => {
    const r = await initCinetPayPayment({ orderId: 'o2', amount: 1000, description: 'x', kind: 'contribution' })
    expect(r.payUrl).toContain('/dev/payment-simulator?kind=contribution&id=o2&method=cinetpay')
  })
})
