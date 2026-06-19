/**
 * lib/signing.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Utilitaire de signature/vérification HMAC-SHA256 pour les QR codes tickets.
 *
 * Responsabilités :
 *   signPayload(payload)          → calcule la signature d'un payload QR
 *   verifySignature(payload, sig) → vérifie une signature en temps constant
 *   buildQRPayload(...)           → construit un payload canonique
 *   parseQRPayload(rawString)     → parse + valide un JSON brut scanné
 *
 * Variable d'environnement requise :
 *   QR_SIGNING_SECRET  – clé HMAC (min 32 chars recommandé)
 *   Générer avec : openssl rand -hex 32
 *
 * ────────────────── Architecture de la signature ─────────────────────────────
 *
 *   Payload QR (encodé dans l'image) :
 *     { qr: "<UUID-v4>", id: "<ticketId>", ev: "<eventId>", v: 1 }
 *
 *   Chaîne canonique signée :
 *     "<qr>|<id>|<ev>"
 *
 *   Signature :
 *     HMAC-SHA256( "<qr>|<id>|<ev>", QR_SIGNING_SECRET ) → hex (64 chars)
 *
 *   Stockage :
 *     ticket.qrCode    ← payload.qr  (UUID unique par ticket)
 *     ticket.signature ← HMAC hex    (jamais exposé dans le QR)
 *
 *   Vérification au scan :
 *     Le scanner envoie { qr, id, ev } → serveur recalcule → timingSafeEqual
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { createHmac, timingSafeEqual } from 'crypto'

// ─── Types ────────────────────────────────────────────────────────────────────

/** Structure du payload encodé dans chaque image QR. */
export interface QRPayload {
  /** UUID v4 — identifiant unique du QR (≠ ticketId) */
  qr: string
  /** ticketId — CUID Prisma du ticket */
  id: string
  /** eventId — CUID Prisma de l'événement */
  ev: string
  /** Version du schéma (rétrocompatibilité future) */
  v: number
}

/** Résultat du parse d'un payload brut. */
export type ParseResult =
  | { ok: true;  payload: QRPayload }
  | { ok: false; reason: string }

// ─── Configuration ────────────────────────────────────────────────────────────

const HMAC_ALGORITHM = 'sha256'
const CURRENT_VERSION = 1

// Résolution lazy : la clé est lue à chaque appel pour éviter un throw
// au moment de l'import (qui ferait échouer le build Vercel si la var n'est
// pas encore configurée). L'erreur est levée à l'exécution, pas à l'import.
function getSigningSecret(): string {
  const secret =
    process.env.QR_SIGNING_SECRET ??
    process.env.QR_SECRET ??
    'dev_signing_secret_CHANGE_IN_PRODUCTION'

  if (
    process.env.NODE_ENV === 'production' &&
    secret === 'dev_signing_secret_CHANGE_IN_PRODUCTION'
  ) {
    throw new Error('[signing] QR_SIGNING_SECRET est obligatoire en production !')
  }
  return secret
}

// ─── Chaîne canonique ─────────────────────────────────────────────────────────

/**
 * Construit la chaîne canonique qui sera signée.
 * Format déterministe : "<qr>|<id>|<ev>"
 * (ordre fixe, séparateur |, pas d'espaces)
 */
function canonicalize(payload: Pick<QRPayload, 'qr' | 'id' | 'ev'>): string {
  return `${payload.qr}|${payload.id}|${payload.ev}`
}

// ─── API publique ─────────────────────────────────────────────────────────────

/**
 * Signe un payload QR avec HMAC-SHA256.
 *
 * @param payload  Payload QR (au moins { qr, id, ev })
 * @returns        Signature hexadécimale (64 caractères)
 *
 * @example
 *   const sig = signPayload({ qr: uuidv4(), id: ticketId, ev: eventId, v: 1 })
 *   // → "a3f2...c8d1"  (64 chars hex)
 */
export function signPayload(payload: Pick<QRPayload, 'qr' | 'id' | 'ev'>): string {
  return createHmac(HMAC_ALGORITHM, getSigningSecret())
    .update(canonicalize(payload))
    .digest('hex')
}

/**
 * Vérifie qu'une signature correspond au payload donné.
 * La comparaison se fait en temps constant (résistant aux timing attacks).
 *
 * @param payload    Payload QR à vérifier
 * @param signature  Signature hexadécimale reçue (depuis la DB)
 * @returns          true si la signature est authentique, false sinon
 *
 * @example
 *   const ok = verifySignature({ qr, id, ev }, ticket.signature)
 *   if (!ok) return { status: 'INVALID', code: 'SIGNATURE_INVALID' }
 */
export function verifySignature(
  payload:   Pick<QRPayload, 'qr' | 'id' | 'ev'>,
  signature: string
): boolean {
  if (!signature || typeof signature !== 'string') return false

  const expected = signPayload(payload)

  try {
    const bufExpected = Buffer.from(expected,  'hex')
    const bufReceived = Buffer.from(signature, 'hex')

    // timingSafeEqual exige des buffers de longueur identique
    if (bufExpected.length !== bufReceived.length) return false

    return timingSafeEqual(bufExpected, bufReceived)
  } catch {
    // Buffer.from lève si `signature` contient des caractères non-hex
    return false
  }
}

/**
 * Construit un payload QR complet et canonique.
 *
 * @param qrCode   UUID v4 stocké dans ticket.qrCode
 * @param ticketId CUID du ticket
 * @param eventId  CUID de l'événement
 */
export function buildQRPayload(
  qrCode:   string,
  ticketId: string,
  eventId:  string
): QRPayload {
  return { qr: qrCode, id: ticketId, ev: eventId, v: CURRENT_VERSION }
}

/**
 * Parse et valide un payload brut provenant du scanner QR (JSON string).
 * Retourne un résultat discriminé (ok/error) sans lever d'exception.
 *
 * @param raw  Chaîne JSON brute lue depuis le QR code
 *
 * @example
 *   const result = parseQRPayload('{"qr":"...","id":"...","ev":"...","v":1}')
 *   if (!result.ok) return { status: 'INVALID', code: 'QR_PAYLOAD_MALFORMED' }
 *   const { payload } = result
 */
export function parseQRPayload(raw: string): ParseResult {
  if (!raw || typeof raw !== 'string') {
    return { ok: false, reason: 'Entrée vide ou non-string' }
  }

  let obj: unknown
  try {
    obj = JSON.parse(raw.trim())
  } catch {
    return { ok: false, reason: 'JSON invalide' }
  }

  if (typeof obj !== 'object' || obj === null) {
    return { ok: false, reason: 'Le payload n\'est pas un objet JSON' }
  }

  const o = obj as Record<string, unknown>

  if (typeof o.qr !== 'string' || !o.qr) {
    return { ok: false, reason: 'Champ "qr" manquant ou invalide' }
  }
  if (typeof o.id !== 'string' || !o.id) {
    return { ok: false, reason: 'Champ "id" manquant ou invalide' }
  }
  if (typeof o.ev !== 'string' || !o.ev) {
    return { ok: false, reason: 'Champ "ev" manquant ou invalide' }
  }

  // Validation UUID v4 basique pour le champ qr
  const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if (!UUID_V4_RE.test(o.qr)) {
    return { ok: false, reason: 'Le champ "qr" n\'est pas un UUID v4 valide' }
  }

  return {
    ok: true,
    payload: {
      qr: o.qr,
      id: o.id,
      ev: o.ev,
      v:  typeof o.v === 'number' ? o.v : CURRENT_VERSION,
    },
  }
}
