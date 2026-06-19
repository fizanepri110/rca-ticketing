/**
 * POST /api/tickets/generate
 * ─────────────────────────────────────────────────────────────────────────────
 * Crée un ticket PAYÉ et génère son QR code signé.
 *
 * Cet endpoint est appelé par :
 *   - Le webhook de confirmation de paiement (après Orange/Moov Money)
 *   - Un système back-office interne (création manuelle)
 *
 * Sécurité : clé API interne (X-API-Key ou Authorization: Bearer)
 *
 * Flux :
 *   1. Valider la clé API
 *   2. Valider les données d'entrée (Zod)
 *   3. Vérifier la disponibilité (catégorie + places)
 *   4. Résoudre ou créer le client
 *   5. Transaction atomique :
 *       a. Décrémenter availableSeats
 *       b. Créer le ticket (statut PAID)
 *       c. Enregistrer le paiement (statut SUCCESS)
 *       d. Recalculer la signature avec le vrai ticketId
 *   6. Générer l'image QR base64
 *   7. Retourner ticket + QR data
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateQRCode, generateQRImage, computeSignature } from '@/lib/qr'
import { validateApiKey } from '@/lib/api-key'
import { TicketStatus, PaymentStatus, PaymentMethod, EventStatus } from '@prisma/client'
import { z } from 'zod'

// ── Schéma d'entrée ────────────────────────────────────────────────────────

const GenerateTicketSchema = z.object({
  /** ID de la catégorie de billet (Standard / VIP / VVIP…) */
  ticketCategoryId: z.string().cuid({ message: 'ticketCategoryId doit être un CUID valide' }),

  /** ID de l'événement (double vérification de cohérence) */
  eventId: z.string().cuid({ message: 'eventId doit être un CUID valide' }),

  /** Informations client : soit clientId existant, soit phone + name pour créer */
  client: z.union([
    z.object({ id: z.string().cuid() }),
    z.object({ phone: z.string().min(8), name: z.string().min(2), email: z.string().email().optional() }),
  ]),

  /** Informations de paiement déjà confirmé */
  payment: z.object({
    transactionId: z.string().min(1),                    // ID transaction opérateur
    method:        z.nativeEnum(PaymentMethod),
    amount:        z.number().int().positive().optional(), // Si omis, prix de la catégorie
    operatorRef:   z.string().optional(),
  }),
})

export type GenerateTicketInput = z.infer<typeof GenerateTicketSchema>

// ── Handler ────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  // ── 1. Authentification par clé API ─────────────────────────────────────
  const auth = validateApiKey(request, 'internal')
  if (!auth.ok) return auth.response

  // ── 2. Validation du body ────────────────────────────────────────────────
  let input: GenerateTicketInput
  try {
    const body = await request.json()
    input = GenerateTicketSchema.parse(body)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Données invalides', code: 'VALIDATION_ERROR', details: error.errors },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 })
  }

  const { ticketCategoryId, eventId, client: clientInput, payment: paymentInput } = input

  try {
    // ── 3. Vérifier la catégorie et l'événement ───────────────────────────
    const category = await prisma.ticketCategory.findUnique({
      where: { id: ticketCategoryId },
      include: {
        event: {
          select: { id: true, title: true, date: true, location: true, status: true, organizerId: true },
        },
      },
    })

    if (!category) {
      return NextResponse.json(
        { error: 'Catégorie de billet introuvable', code: 'CATEGORY_NOT_FOUND' },
        { status: 404 }
      )
    }

    if (category.eventId !== eventId) {
      return NextResponse.json(
        { error: 'La catégorie ne correspond pas à l\'événement indiqué', code: 'EVENT_MISMATCH' },
        { status: 400 }
      )
    }

    if (category.event.status !== EventStatus.PUBLISHED) {
      return NextResponse.json(
        { error: `L'événement n'est pas publié (statut: ${category.event.status})`, code: 'EVENT_NOT_PUBLISHED' },
        { status: 400 }
      )
    }

    if (category.availableSeats <= 0) {
      return NextResponse.json(
        { error: 'Plus aucune place disponible dans cette catégorie', code: 'NO_SEATS_AVAILABLE' },
        { status: 409 }
      )
    }

    // ── 4. Vérifier l'unicité du transactionId ───────────────────────────
    const existingPayment = await prisma.payment.findUnique({
      where: { transactionId: paymentInput.transactionId },
      include: { ticket: { select: { id: true, qrCode: true } } },
    })

    if (existingPayment) {
      // Idempotence : si le ticket existe déjà pour cette transaction, on le retourne
      console.warn(`[GENERATE] Transaction ${paymentInput.transactionId} déjà traitée → idempotence`)
      const qrImage = await generateQRImage(
        existingPayment.ticket.qrCode,
        existingPayment.ticket.id,
        eventId
      )
      return NextResponse.json({
        ticketId:    existingPayment.ticket.id,
        qrCode:      existingPayment.ticket.qrCode,
        qrDataUrl:   qrImage,
        idempotent:  true,
        message:     'Ticket déjà généré pour cette transaction (réponse idempotente)',
      }, { status: 200 })
    }

    // ── 5. Résoudre ou créer l'utilisateur client ────────────────────────
    let clientId: string
    if ('id' in clientInput) {
      const existing = await prisma.user.findUnique({ where: { id: clientInput.id } })
      if (!existing) {
        return NextResponse.json(
          { error: 'Client introuvable', code: 'CLIENT_NOT_FOUND' },
          { status: 404 }
        )
      }
      clientId = existing.id
    } else {
      // Upsert par numéro de téléphone
      const bcrypt = await import('bcryptjs')
      const upserted = await prisma.user.upsert({
        where:  { phone: clientInput.phone },
        update: { name: clientInput.name, ...(clientInput.email ? { email: clientInput.email } : {}) },
        create: {
          phone:        clientInput.phone,
          name:         clientInput.name,
          email:        clientInput.email,
          role:         'CLIENT',
          passwordHash: await bcrypt.hash(Math.random().toString(36) + Date.now(), 8),
        },
      })
      clientId = upserted.id
    }

    // ── 6. Transaction atomique ──────────────────────────────────────────
    const result = await prisma.$transaction(async (tx) => {
      // a. Re-vérifier et décrémenter les places (évite l'overselling en concurrence)
      const cat = await tx.ticketCategory.findUnique({
        where: { id: ticketCategoryId },
        select: { availableSeats: true, price: true },
      })
      if (!cat || cat.availableSeats <= 0) {
        throw new Error('SEATS_GONE') // Capturé en dehors de la transaction
      }

      await tx.ticketCategory.update({
        where: { id: ticketCategoryId },
        data:  { availableSeats: { decrement: 1 } },
      })

      // b. Pré-générer un UUID pour le QR (sera signé avec le ticketId réel après création)
      const tempQRCode = crypto.randomUUID()

      // c. Créer le ticket en statut PAID directement (paiement déjà confirmé)
      const ticket = await tx.ticket.create({
        data: {
          clientId,
          eventId,
          categoryId: ticketCategoryId,
          qrCode:     tempQRCode,   // Sera mis à jour avec la vraie signature ci-dessous
          signature:  'PENDING',    // Placeholder le temps d'avoir le ticketId réel
          status:     TicketStatus.PAID,
        },
      })

      // d. Maintenant que le ticketId est connu, calculer la signature définitive
      const { qrCode, signature } = generateQRCode(ticket.id, eventId)
      // Remplacer le QR et la signature par les valeurs définitives
      const finalTicket = await tx.ticket.update({
        where: { id: ticket.id },
        data:  { qrCode, signature },
      })

      // e. Enregistrer le paiement confirmé
      await tx.payment.create({
        data: {
          ticketId:      finalTicket.id,
          transactionId: paymentInput.transactionId,
          amount:        paymentInput.amount ?? cat.price,
          method:        paymentInput.method,
          status:        PaymentStatus.SUCCESS,
          operatorRef:   paymentInput.operatorRef,
        },
      })

      return finalTicket
    })

    // ── 7. Générer l'image QR code ────────────────────────────────────────
    const qrDataUrl = await generateQRImage(result.qrCode, result.id, eventId)

    // ── 8. Réponse ────────────────────────────────────────────────────────
    return NextResponse.json(
      {
        // ── Données du ticket ──
        ticketId:  result.id,
        status:    result.status,
        createdAt: result.createdAt,

        // ── QR Code ──
        qrCode:    result.qrCode,          // UUID v4 (contenu du QR)
        signature: result.signature,        // HMAC-SHA256 (vérification serveur)
        qrDataUrl,                          // Data URL base64 PNG (prêt à afficher)

        // ── Payload encodé dans le QR (à stocker offline côté client) ──
        qrPayload: { qr: result.qrCode, id: result.id, ev: eventId, v: 1 },

        // ── Infos événement ──
        event: {
          id:       category.event.id,
          title:    category.event.title,
          date:     category.event.date,
          location: category.event.location,
        },

        // ── Infos catégorie ──
        category: {
          id:    category.id,
          name:  category.name,
          price: category.price,
          color: category.color,
        },
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof Error && error.message === 'SEATS_GONE') {
      return NextResponse.json(
        { error: 'Race condition : plus de places disponibles', code: 'NO_SEATS_AVAILABLE' },
        { status: 409 }
      )
    }
    console.error('[POST /api/tickets/generate]', error)
    return NextResponse.json(
      { error: 'Erreur serveur interne', code: 'INTERNAL_ERROR' },
      { status: 500 }
    )
  }
}
