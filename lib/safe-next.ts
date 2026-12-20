/**
 * Lit le paramètre ?next= d'une URL et ne le renvoie que s'il pointe vers une
 * page de ce site (évite les redirections vers un site externe).
 */
export function safeNext(search: string): string | null {
  const next = new URLSearchParams(search).get('next')
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  return next
}
