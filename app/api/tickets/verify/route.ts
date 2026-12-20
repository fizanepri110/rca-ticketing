/**
 * app/api/tickets/verify/route.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * POST /api/tickets/verify  — Vérification et consommation d'un ticket QR
 * GET  /api/tickets/verify  — Consultation d'un ticket sans le consommer
 *
 * Appelé par :
 *   • Application scanner contrôleurs  (clé API: SCANNER_API_KEY)
 *   • Back-office organisateur          (clé API: INTERNAL_API_KEY)
 *   • Interface web contrôleur          (session JWT — fallback)
 *
 * ─── Entrée POST ──────────────────────────────────────────────────────────────
 *
 *  Option A — payload brut du QR (recommandé depuis l'app scanner) :
 *    { "qrPayload": "{\"qr\":\"...\",\"id\":\"...\",\"ev\":\"...\"}" }
 *
 *  Option B — champs séparés (depuis un formulaire ou API interne) :
 *    { "qrCode": "<uuid>", "ticketId": "<cuid>", "eventId": "<cuid>" }
 *
 * ─── Réponses ─────────────────────────────────────────────────────────────────
 *
 *  Toujours HTTP 200 (l'app scanner ne doit gérer qu'un seul code HTTP).
 *  La sémantique est portée par { status, code }.
 *
 *  status          code                  Condition
 *  ──────────────  ────────────────────  ──────────────────────────────────────
 *  VALID           TICKET_VALID          PAID + sig OK → marqué USED
 *  ALREADY_USED    TICKET_ALREADY_USED   Déjà USED
 *  ALREADY_USED    CONCURRENT_SCAN       Double-scan simultané (race condition)
 *  INVALID         SIGNATURE_INVALID     HMAC incorrect → falsification détectée
 *  INVALID         PAYMENT_PENDING       Statut PENDING_PAYMENT
 *  INVALID         TICKET_CANCELLED      Statut CANCELLED
 *  INVALID         EVENT_MISMATCH        eventId QR ≠ ticket.eventId
 *  INVALID         TICKET_NOT_FOUND      Ticket introuvable
 *  INVALID         QR_PAYLOAD_MALFORMED  JSON invalide
 *  INVALID         VALIDATION_ERROR      Champs requis manquants
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse }         from 'next/server'
import { prisma }                            from '@/lib/prisma'
import { verifySignature, parseQRPayload }   from '@/lib/signing'
import { validateApiKeyOrSession }           from '@/lib/api-key'
import { canScanEvent }                      from '@/lib/scan-access'
import { TicketStatus }                      from '@prisma/client'
import { z }                                 from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type VerifyStatus = 'VALID' | 'ALREADY_USED' | 'INVALID'

export type VerifyCode =
  | 'TICKET_VALID'
  | 'TICKET_ALREADY_USED'
  | 'CONCURRENT_SCAN'
  | 'SIGNATURE_INVALID'
  | 'PAYMENT_PENDING'
  | 'TICKET_CANCELLED'
  | 'EVENT_MISMATCH'
  | 'TICKET_NOT_FOUND'
  | 'QR_PAYLOAD_MALFORMED'
  | 'VALIDATION_ERROR'

export interface EventInfo {
  id:       string
  title:    string
  date:     string   // ISO 8601
  location: string
}

export interface VerifyResponse {
  status:     VerifyStatus
  code:       VerifyCode
  message:    string
  scannedAt?: string       // ISO 8601 — présent si VALID ou ALREADY_USED
  eventInfo?: EventInfo
  ticket?: {
    id:        string
    status:    TicketStatus
    scannedAt: string | null
  }
  holder?: {
    name:  string
    phone: string
  }
  category?: {
    name:  string
    color: string | null
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Schéma de validation de l'entrée
// ─────────────────────────────────────────────────────────────────────────────

const VerifySchema = z.union(
  [
    // Option A : payload brut du QR (string JSON) — chaîne vide traitée par parseQRPayload
    z.object({ qrPayload: z.string() }),

    // Option B : champs séparés
    z.object({
      qrCode:   z.string().uuid(),
      ticketId: z.string().cuid(),
      eventId:  z.string().cuid().optional(),
    }),
  ],
  { error: 'Fournir soit qrPayload, soit { qrCode, ticketId }' }
)

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/tickets/verify?ticketId=xxx
// Consultation sans consommation (tableau de bord, audit)
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await validateApiKeyOrSession(request, 'scanner')
  if (!auth.ok) return auth.response

  const ticketId = request.nextUrl.searchParams.get('ticketId')
  if (!ticketId) {
    return NextResponse.json(
      { error: 'Paramètre ticketId manquant' },
      { status: 400 }
    )
  }

  const ticket = await prisma.ticket.findUnique({
    where:   { id: ticketId },
    include: {
      event:    { select: { id: true, title: true, date: true, location: true, organizerId: true } },
      category: { select: { name: true, color: true } },
      client:   { select: { name: true, phone: true } },
      payment:  { select: { amount: true, method: true, status: true } },
    },
  })

  if (!ticket) {
    return NextResponse.json(
      { error: 'Ticket introuvable', code: 'TICKET_NOT_FOUND' },
      { status: 404 }
    )
  }

  if (auth.session && !(await canScanEvent(auth.session, ticket.event.organizerId))) {
    return NextResponse.json({ error: 'Billet introuvable', code: 'TICKET_NOT_FOUND' }, { status: 404 })
  }

  return NextResponse.json({
    ticketId:  ticket.id,
    status:    ticket.status,
    scannedAt: ticket.scannedAt?.toISOString() ?? null,
    eventInfo: toEventInfo(ticket.event),
    category:  ticket.category,
    holder:    ticket.client,
    payment:   ticket.payment,
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/tickets/verify
// Vérification + consommation du ticket
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest): Promise<NextResponse<VerifyResponse>> {
  // ── 1. Auth — clé API (scanner / internal) ou session JWT ─────────────────
  const auth = await validateApiKeyOrSession(request, 'scanner')
  if (!auth.ok) return auth.response as NextResponse<VerifyResponse>

  // ── 2. Parse + validation du body ─────────────────────────────────────────
  let qrCode:   string
  let ticketId: string
  let eventId:  string | undefined

  try {
    const body   = await request.json()
    const parsed = VerifySchema.parse(body)

    if ('qrPayload' in parsed) {
      // Option A : décode le JSON brut du QR
      const result = parseQRPayload(parsed.qrPayload)
      if (!result.ok) {
        return respond('INVALID', 'QR_PAYLOAD_MALFORMED', `Payload QR illisible : ${result.reason}`)
      }
      qrCode   = result.payload.qr
      ticketId = result.payload.id
      eventId  = result.payload.ev
    } else {
      // Option B : champs séparés
      qrCode   = parsed.qrCode
      ticketId = parsed.ticketId
      eventId  = parsed.eventId
    }
  } catch (err) {
    if (err instanceof z.ZodError) {
      return respond('INVALID', 'VALIDATION_ERROR', err.issues[0]?.message ?? 'Données invalides')
    }
    return respond('INVALID', 'VALIDATION_ERROR', 'Corps de requête JSON invalide')
  }

  // ── 3. Récupération du ticket ──────────────────────────────────────────────
  //    Double-clé : id + qrCode → impossible de deviner un des deux sans l'autre
  const ticket = await prisma.ticket.findUnique({
    where:   { id: ticketId, qrCode },
    include: {
      event:    { select: { id: true, title: true, date: true, location: true, organizerId: true } },
      category: { select: { name: true, color: true } },
      client:   { select: { name: true, phone: true } },
    },
  })

  if (!ticket) {
    return respond('INVALID', 'TICKET_NOT_FOUND',
      'Ticket introuvable — le QR code ne correspond à aucun billet valide.'
    )
  }

  // Un contrôleur ne peut scanner que les billets des événements de SON
  // organisateur ; un organisateur, que ceux de ses propres événements.
  // (Les clés API internes ne sont pas limitées.)
  if (auth.session && !(await canScanEvent(auth.session, ticket.event.organizerId))) {
    return respond('INVALID', 'EVENT_MISMATCH',
      'Ce billet concerne un événement que vous n\'êtes pas autorisé à contrôler.'
    )
  }

  const eventInfo = toEventInfo(ticket.event)
  const holder    = ticket.client
  const category  = ticket.category

  // ── 4. Vérification de la signature HMAC-SHA256 ───────────────────────────
  //    On recalcule et compare en temps constant (timingSafeEqual dans signing.ts)
  const sigOk = verifySignature(
    { qr: qrCode, id: ticketId, ev: ticket.eventId },
    ticket.signature
  )
  if (!sigOk) {
    return respond(
      'INVALID', 'SIGNATURE_INVALID',
      '⚠️ Signature invalide — ce billet est potentiellement falsifié.',
      undefined, eventInfo, undefined, category
    )
  }

  // ── 5. Cohérence de l'événement ────────────────────────────────────────────
  if (eventId && ticket.eventId !== eventId) {
    return respond(
      'INVALID', 'EVENT_MISMATCH',
      `Ce billet appartient à un autre événement : "${ticket.event.title}".`,
      undefined, eventInfo, holder, category
    )
  }

  // ── 6. Branchement selon le statut courant ─────────────────────────────────
  switch (ticket.status) {

    case TicketStatus.USED:
      return respond(
        'ALREADY_USED', 'TICKET_ALREADY_USED',
        `🚫 Billet déjà utilisé le ${fmt(ticket.scannedAt)}.`,
        ticket.scannedAt?.toISOString(),
        eventInfo, holder, category,
        { id: ticket.id, status: ticket.status, scannedAt: ticket.scannedAt?.toISOString() ?? null }
      )

    case TicketStatus.PENDING_PAYMENT:
      return respond(
        'INVALID', 'PAYMENT_PENDING',
        '💳 Paiement non encore confirmé — ce billet n\'est pas encore actif.',
        undefined, eventInfo, holder, category
      )

    case TicketStatus.CANCELLED:
      return respond(
        'INVALID', 'TICKET_CANCELLED',
        '❌ Ce billet a été annulé.',
        undefined, eventInfo, holder, category
      )

    case TicketStatus.PAID:
      break  // ← On continue vers la consommation

    default:
      return respond(
        'INVALID', 'VALIDATION_ERROR',
        `Statut inattendu : ${ticket.status}.`,
        undefined, eventInfo, holder, category
      )
  }

  // ── 7. Consommation atomique (anti double-scan concurrent) ─────────────────
  const scannedAt = new Date()

  try {
    await prisma.$transaction(async (tx) => {
      // Re-lecture avec verrou implicite dans la transaction
      const fresh = await tx.ticket.findUnique({
        where:  { id: ticketId },
        select: { status: true },
      })

      // Si entre le SELECT du dessus et maintenant un autre process a scanné
      if (!fresh || fresh.status !== TicketStatus.PAID) {
        throw new Error('CONCURRENT_SCAN')
      }

      await tx.ticket.update({
        where: { id: ticketId },
        data:  { status: TicketStatus.USED, scannedAt, scannedBy: auth.session?.sub ?? null },
      })
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'CONCURRENT_SCAN') {
      // Relecture pour avoir le vrai scannedAt posé par l'autre processus
      const refreshed = await prisma.ticket.findUnique({
        where:  { id: ticketId },
        select: { scannedAt: true },
      })
      return respond(
        'ALREADY_USED', 'CONCURRENT_SCAN',
        `🚫 Scan concurrent détecté — billet consommé simultanément le ${fmt(refreshed?.scannedAt ?? null)}.`,
        refreshed?.scannedAt?.toISOString(),
        eventInfo, holder, category,
        { id: ticketId, status: TicketStatus.USED, scannedAt: refreshed?.scannedAt?.toISOString() ?? null }
      )
    }
    // Autre erreur DB → on laisse Next.js gérer le 500
    throw err
  }

  // ── 8. Succès ──────────────────────────────────────────────────────────────
  console.info(
    `[verify] ✅ VALID  ticket=${ticketId}  event="${ticket.event.title}"` +
    `  holder="${holder.name}"  at=${scannedAt.toISOString()}`
  )

  return respond(
    'VALID', 'TICKET_VALID',
    '✅ Billet valide — accès autorisé.',
    scannedAt.toISOString(),
    eventInfo, holder, category,
    { id: ticketId, status: TicketStatus.USED, scannedAt: scannedAt.toISOString() }
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers internes
// ─────────────────────────────────────────────────────────────────────────────

function respond(
  status:    VerifyStatus,
  code:      VerifyCode,
  message:   string,
  scannedAt?: string,
  eventInfo?: EventInfo,
  holder?:    { name: string; phone: string },
  category?:  { name: string; color: string | null },
  ticket?:    { id: string; status: TicketStatus; scannedAt: string | null }
): NextResponse<VerifyResponse> {
  const body: VerifyResponse = { status, code, message }
  if (scannedAt) body.scannedAt = scannedAt
  if (eventInfo) body.eventInfo = eventInfo
  if (holder)    body.holder    = holder
  if (category)  body.category  = category
  if (ticket)    body.ticket    = ticket
  return NextResponse.json(body, { status: 200 })
}

function toEventInfo(
  event: { id: string; title: string; date: Date; location: string }
): EventInfo {
  return { id: event.id, title: event.title, date: event.date.toISOString(), location: event.location }
}

function fmt(date: Date | null | undefined): string {
  if (!date) return 'date inconnue'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(date)
}
