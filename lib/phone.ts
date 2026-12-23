/**
 * Mise en forme des numéros de téléphone.
 * ─────────────────────────────────────────────────────────────────────────────
 * Le numéro sert d'identifiant : « +236 75 00 00 00 », « 75000000 » et
 * « 0023675000000 » doivent désigner le même compte.
 *  - espaces, points, tirets et parenthèses sont retirés
 *  - « 00 » au début devient « + »
 *  - 8 chiffres seuls = numéro centrafricain → +236 devant
 *  - « 236 » + 8 chiffres → + devant
 * ─────────────────────────────────────────────────────────────────────────────
 */
export function normalizePhone(raw: string): string {
  let p = raw.trim().replace(/[\s.\-()]/g, '')
  if (p.startsWith('00')) p = '+' + p.slice(2)
  if (/^\d{8}$/.test(p)) return '+236' + p
  if (/^236\d{8}$/.test(p)) return '+' + p
  return p
}
