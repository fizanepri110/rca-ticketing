'use client'

import { usePathname, useRouter } from 'next/navigation'

/**
 * Bouton « ← Retour » : revient à la page précédente.
 * Si on est arrivé directement sur la page (lien partagé), il ramène à
 * l'accueil (ou à `fallback`). Caché sur la page d'accueil.
 */
export default function BackButton({ fallback = '/', light = false }: { fallback?: string; light?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  if (pathname === '/') return null

  function goBack() {
    const cameFromSite = typeof document !== 'undefined' && document.referrer.startsWith(window.location.origin)
    if (cameFromSite && window.history.length > 1) router.back()
    else router.push(fallback)
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Revenir à la page précédente"
      className="mono"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
        background: 'transparent', border: `2px solid ${light ? 'var(--paper)' : 'var(--ink)'}`,
        color: light ? 'var(--paper)' : 'var(--ink)', padding: '0.3rem 0.75rem',
        fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
      }}
    >
      ← Retour
    </button>
  )
}
