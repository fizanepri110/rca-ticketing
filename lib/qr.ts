/**
 * lib/qr.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Utilitaires cryptographiques pour la génération et la vérification des QR codes.
 *
 * Architecture de sécurité :
 * ┌─────────────────────────────────────────────────────────────┐
 * │  QR Code = JSON encodé dans l'image                        │
 * │  { qr: <UUID v4>, id: <ticketId>, ev: <eventId> }          │
 * │                                                            │
 * │  Signature = HMAC-SHA256( qr|id|ev , QR_SECRET )           │
 * │  stockée côté serveur dans ticket.signature                 │
 * │                                                            │
 * │  Au scan → le client envoie { qr, id, ev }                 │
 * │  Le serveur recalcule la signature et compare              │
 * │  en temps constant (timingSafeEqual)                       │
 * └─────────────────────────────────────────────────────────────┘
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { createHmac, timingSafeEqual } from 'crypto'
import { v4 as uuidv4 } from 'uuid'
import QRCode from 'qrcode'

// ── Configuration ─────────────────────────────────────────────────────────────

const QR_SECRET = process.env.QR_SECRET ?? 'dev_qr_secret_change_in_production'
const ALGORITHM  = 'sha256'

/** Payload encodé dans chaque QR code (contenu de l'image) */
export interface QRPayload {
  qr: string   // UUID v4 unique par ticket
  id: string   // ticketId (cuid)
  ev: string   // eventId  (cuid)
  v:  number   // version du schéma (pour rétrocompatibilité future)
}

/** Résultat de la génération */
export interface GeneratedQR {
  /** UUID v4 – stocké dans ticket.qrCode */
  qrCode: string
  /** HMAC-SHA256 – stocké dans ticket.signature */
  signature: string
  /** Payload JSON encodé dans l'image QR */
  payload: QRPayload
}

// ── Génération ────────────────────────────────────────────────────────────────

/**
 * Génère un identifiant QR unique (UUID v4) et sa signature HMAC-SHA256.
 *
 * IMPORTANT : ticketId doit être l'ID final du ticket tel qu'il est stocké
 * en base. Utilisez cette fonction APRÈS la création du ticket en DB.
 */
export function generateQRCode(ticketId: string, eventId: string): GeneratedQR {
  const qrCode  = uuidv4()
  const payload: QRPayload = { qr: qrCode, id: ticketId, ev: eventId, v: 1 }
  const signature = computeSignature(qrCode, ticketId, eventId)
  return { qrCode, signature, payload }
}

/**
 * Calcule la signature HMAC-SHA256 d'un ticket.
 * Payload canonique = "<qrCode>|<ticketId>|<eventId>"
 */
export function computeSignature(
  qrCode: string,
  ticketId: string,
  eventId: string
): string {
  return createHmac(ALGORITHM, QR_SECRET)
    .update(`${qrCode}|${ticketId}|${eventId}`)
    .digest('hex')
}

// ── Vérification ──────────────────────────────────────────────────────────────

/**
 * Vérifie l'authenticité d'un QR code en comparant les signatures
 * en temps constant (résistant aux timing attacks).
 *
 * @returns true si la signature est valide, false sinon.
 */
export function verifyQRSignature(
  qrCode: string,
  ticketId: string,
  eventId: string,
  signatureToCheck: string
): boolean {
  const expected = computeSignature(qrCode, ticketId, eventId)
  try {
    const bufExpected = Buffer.from(expected,       'hex')
    const bufReceived = Buffer.from(signatureToCheck, 'hex')
    // Les deux buffers doivent avoir la même longueur pour timingSafeEqual
    if (bufExpected.length !== bufReceived.length) return false
    return timingSafeEqual(bufExpected, bufReceived)
  } catch {
    // Buffer.from peut lever une erreur si la signature n'est pas un hex valide
    return false
  }
}

/**
 * Parse et valide un payload QR code brut (chaîne JSON).
 * Retourne null si le format est invalide.
 */
export function parseQRPayload(raw: string): QRPayload | null {
  try {
    const obj = JSON.parse(raw)
    if (
      typeof obj === 'object' &&
      typeof obj.qr === 'string' &&
      typeof obj.id === 'string' &&
      typeof obj.ev === 'string'
    ) {
      return { qr: obj.qr, id: obj.id, ev: obj.ev, v: obj.v ?? 1 }
    }
    return null
  } catch {
    return null
  }
}

// ── Génération d'image ────────────────────────────────────────────────────────

/**
 * Génère l'image QR code en Data URL base64 (png).
 * Embarque le payload JSON pour la validation offline.
 *
 * @param size  Taille en pixels (défaut : 300)
 */
export async function generateQRImage(
  qrCode: string,
  ticketId: string,
  eventId: string,
  size = 300
): Promise<string> {
  const payload: QRPayload = { qr: qrCode, id: ticketId, ev: eventId, v: 1 }
  return QRCode.toDataURL(JSON.stringify(payload), {
    errorCorrectionLevel: 'H',   // Niveau H = 30% de données de correction
    margin: 2,
    width: size,
    color: { dark: '#1a1a2e', light: '#ffffff' },
  })
}

/**
 * Génère l'image QR code sous forme de Buffer PNG.
 * Utile pour l'envoi par SMS/email sans Data URL.
 */
export async function generateQRBuffer(
  qrCode: string,
  ticketId: string,
  eventId: string,
  size = 300
): Promise<Buffer> {
  const payload: QRPayload = { qr: qrCode, id: ticketId, ev: eventId, v: 1 }
  return QRCode.toBuffer(JSON.stringify(payload), {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: size,
  })
}

// ── Alias rétrocompatible (ne pas casser l'existant) ─────────────────────────
/** @deprecated Utiliser computeSignature() */
export const signQRCode = computeSignature
