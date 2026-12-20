/**
 * lib/api-key.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Protection des endpoints internes (scan app, callbacks paiement) par clé API.
 *
 * Deux niveaux de clés :
 *  - INTERNAL_API_KEY  → lecture/écriture (génération + vérification de tickets)
 *  - SCANNER_API_KEY   → lecture seule   (vérification uniquement – scan app)
 *
 * Usage dans un Route Handler :
 *   const auth = validateApiKey(request, 'internal')
 *   if (!auth.ok) return auth.response
 *
 * Format accepté dans les headers :
 *   X-API-Key: <clé>
 *   Authorization: Bearer <clé>    (alternative REST-standard)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { timingSafeEqual } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

// ── Clés configurées ──────────────────────────────────────────────────────────

const KEYS: Record<ApiKeyScope, string | undefined> = {
  internal: process.env.INTERNAL_API_KEY,  // Accès complet (génération + vérification)
  scanner:  process.env.SCANNER_API_KEY,   // Accès scan uniquement
  webhook:  process.env.WEBHOOK_API_KEY,   // Callbacks opérateurs de paiement
}

export type ApiKeyScope = 'internal' | 'scanner' | 'webhook'

type ValidationResult =
  | { ok: true;  scope: ApiKeyScope; session?: JWTPayload }
  | { ok: false; response: NextResponse }

// ── Comparaison en temps constant (anti-timing-attack) ─────────────────────

function safeCompare(a: string, b: string): boolean {
  try {
    // timingSafeEqual exige des buffers de longueur identique
    const bufA = Buffer.from(a, 'utf8')
    const bufB = Buffer.from(b, 'utf8')
    if (bufA.length !== bufB.length) return false
    return timingSafeEqual(bufA, bufB)
  } catch {
    return false
  }
}

// ── Extraction de la clé depuis les headers ────────────────────────────────

function extractKey(request: NextRequest): string | null {
  // Priorité 1 : header dédié X-API-Key
  const xApiKey = request.headers.get('x-api-key')
  if (xApiKey) return xApiKey.trim()

  // Priorité 2 : Authorization: Bearer <key>
  const auth = request.headers.get('authorization')
  if (auth?.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim()
  }

  return null
}

// ── Fonction principale de validation ─────────────────────────────────────

/**
 * Valide la clé API d'une requête pour le scope demandé.
 *
 * En développement (NODE_ENV !== 'production') et si aucune clé n'est configurée,
 * la validation est bypassée automatiquement (avec un warning dans les logs).
 */
export function validateApiKey(
  request: NextRequest,
  requiredScope: ApiKeyScope = 'internal'
): ValidationResult {
  const providedKey = extractKey(request)
  const expectedKey = KEYS[requiredScope]

  // ── Mode développement sans clé configurée : bypass avec warning ──────────
  if (!expectedKey) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[API-KEY] ⚠️  Aucune clé ${requiredScope.toUpperCase()}_API_KEY configurée. ` +
        `Accès autorisé en mode développement. Configurez la variable d'environnement en production.`
      )
      return { ok: true, scope: requiredScope }
    }
    // En production, une clé non configurée = endpoint désactivé
    console.error(`[API-KEY] ❌ ${requiredScope.toUpperCase()}_API_KEY manquante en production !`)
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Endpoint non configuré', code: 'API_KEY_NOT_SET' },
        { status: 503 }
      ),
    }
  }

  // ── Clé absente dans la requête ───────────────────────────────────────────
  if (!providedKey) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: 'Clé API manquante',
          code: 'API_KEY_MISSING',
          hint: 'Fournissez la clé via le header X-API-Key ou Authorization: Bearer <key>',
        },
        { status: 401 }
      ),
    }
  }

  // ── La clé scanner accepte aussi la clé interne (rétrocompatibilité) ─────
  if (requiredScope === 'scanner') {
    const scannerKey = KEYS.scanner
    const internalKey = KEYS.internal
    const matchesScanner  = scannerKey  ? safeCompare(providedKey, scannerKey)  : false
    const matchesInternal = internalKey ? safeCompare(providedKey, internalKey) : false
    if (matchesScanner || matchesInternal) {
      return { ok: true, scope: matchesInternal ? 'internal' : 'scanner' }
    }
  } else {
    if (safeCompare(providedKey, expectedKey)) {
      return { ok: true, scope: requiredScope }
    }
  }

  // ── Clé invalide ──────────────────────────────────────────────────────────
  console.warn(`[API-KEY] ❌ Tentative d'accès avec clé invalide (scope: ${requiredScope}) – IP: ${request.headers.get('x-forwarded-for') ?? 'unknown'}`)
  return {
    ok: false,
    response: NextResponse.json(
      { error: 'Clé API invalide', code: 'API_KEY_INVALID' },
      { status: 403 }
    ),
  }
}

// ── Helper : accepter JWT OU clé API (endpoints hybrides) ─────────────────

import { getSession } from '@/lib/auth'
import type { JWTPayload } from '@/types'

export async function validateApiKeyOrSession(
  request: NextRequest,
  scope: ApiKeyScope = 'scanner'
): Promise<ValidationResult> {
  // D'abord essayer la clé API (pour les apps internes)
  const providedKey = extractKey(request)
  if (providedKey) {
    return validateApiKey(request, scope)
  }
  // Sinon fallback vers session JWT (pour les contrôleurs connectés via browser)
  const session = await getSession()
  if (session && ['CONTROLLER', 'ORGANIZER'].includes(session.role)) {
    return { ok: true, scope: 'scanner', session }
  }
  return {
    ok: false,
    response: NextResponse.json(
      { error: 'Authentification requise (clé API ou session JWT)', code: 'UNAUTHORIZED' },
      { status: 401 }
    ),
  }
}
