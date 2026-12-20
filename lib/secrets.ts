/**
 * lib/secrets.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Lecture centralisée des clés secrètes.
 *
 * En production, une clé absente ou trop courte fait échouer la requête
 * (plutôt que d'utiliser silencieusement une valeur connue de tous).
 * En développement et en test, une valeur de secours est utilisée.
 *
 * Lecture paresseuse (à l'appel) : `next build` n'a pas besoin des secrets.
 * Compatible Edge Runtime (aucun import Node).
 * ─────────────────────────────────────────────────────────────────────────────
 */

const MIN_LENGTH = 16

export function readSecret(names: string[], devFallback: string): string {
  for (const name of names) {
    const value = process.env[name]
    if (value && value.length >= MIN_LENGTH) return value
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `[config] Variable d'environnement ${names.join(' ou ')} manquante ou trop courte ` +
      `(${MIN_LENGTH} caractères minimum). Configurez-la sur Vercel.`
    )
  }
  return devFallback
}

export function getJwtSecret(): Uint8Array {
  return new TextEncoder().encode(readSecret(['JWT_SECRET'], 'dev_jwt_secret_local_only'))
}

export function getQrSigningSecret(): string {
  return readSecret(['QR_SIGNING_SECRET', 'QR_SECRET'], 'dev_signing_secret_local_only')
}
