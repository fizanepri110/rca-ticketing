'use client'

/**
 * app/scanner/page.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Interface de validation des tickets QR — réservée aux CONTROLLER / ORGANIZER.
 *
 * Machine à états :
 *   idle  ──► scanning ──► loading ──► valid        ──► scanning (auto-reset)
 *                │                 └──► already_used ──► scanning
 *                │                 └──► invalid      ──► scanning
 *                └──► camera_error  (fallback saisie manuelle)
 *
 * Dépendances :
 *   @yudiel/react-qr-scanner  — décodage QR via caméra
 *   /api/tickets/verify       — validation serveur (session JWT cookie)
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import dynamic from 'next/dynamic'

// ── Chargement dynamique (évite le SSR du composant caméra) ──────────────────
const Scanner = dynamic(
  () => import('@yudiel/react-qr-scanner').then((m) => m.Scanner),
  { ssr: false, loading: () => <CameraPlaceholder label="Initialisation caméra…" /> }
)

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type ScanPhase =
  | 'idle'          // Écran d'accueil, caméra éteinte
  | 'scanning'      // Caméra active, attente QR
  | 'loading'       // QR détecté, appel API en cours
  | 'valid'         // ✅ Ticket valide
  | 'already_used'  // ⚠️ Déjà scanné
  | 'invalid'       // ❌ Invalide / erreur métier
  | 'camera_error'  // ⛔ Accès caméra refusé

interface EventInfo {
  id:       string
  title:    string
  date:     string
  location: string
}

interface VerifyResponse {
  status:    'VALID' | 'ALREADY_USED' | 'INVALID'
  code:      string
  message:   string
  scannedAt?: string
  eventInfo?: EventInfo
  ticket?:   { id: string; status: string; scannedAt: string | null }
  holder?:   { name: string; phone: string }
  category?: { name: string; color: string | null }
}

// ─────────────────────────────────────────────────────────────────────────────
// Constantes visuelles
// ─────────────────────────────────────────────────────────────────────────────

const PHASE_CONFIG: Record<ScanPhase, {
  bg:      string
  border:  string
  icon:    string
  label:   string
}> = {
  idle:         { bg: '#1e3a5f', border: 'var(--rca-blue)', icon: '🎟️', label: 'Prêt à scanner'       },
  scanning:     { bg: '#1e3a5f', border: '#3b82f6', icon: '📷', label: 'Pointez vers le QR…'  },
  loading:      { bg: '#1e293b', border: '#6366f1', icon: '⏳', label: 'Vérification…'         },
  valid:        { bg: '#064e3b', border: '#10b981', icon: '✅', label: 'ACCÈS AUTORISÉ'        },
  already_used: { bg: '#78350f', border: '#f59e0b', icon: '⚠️', label: 'DÉJÀ UTILISÉ'         },
  invalid:      { bg: '#7f1d1d', border: '#ef4444', icon: '❌', label: 'ACCÈS REFUSÉ'          },
  camera_error: { bg: '#1e293b', border: '#94a3b8', icon: '⛔', label: 'Caméra inaccessible'  },
}

// Délai avant reset automatique vers 'scanning' (ms)
const AUTO_RESET_MS = 5000

// ─────────────────────────────────────────────────────────────────────────────
// Composant principal
// ─────────────────────────────────────────────────────────────────────────────

export default function ScannerPage() {
  const [phase,       setPhase]       = useState<ScanPhase>('idle')
  const [result,      setResult]      = useState<VerifyResponse | null>(null)
  const [networkErr,  setNetworkErr]  = useState<string | null>(null)
  const [showManual,  setShowManual]  = useState(false)
  const [manualInput, setManualInput] = useState('')
  const [scanCount,   setScanCount]   = useState(0)   // compteur session
  const [isOnline,    setIsOnline]    = useState(true)

  // Référence vers le dernier QR brut traité (anti-doublon immédiat)
  const lastQRRef     = useRef<string>('')
  const autoResetRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const processingRef = useRef(false)  // mutex : un scan à la fois

  // ── Détection réseau ──────────────────────────────────────────────────────
  useEffect(() => {
    const onOnline  = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    setIsOnline(navigator.onLine)
    window.addEventListener('online',  onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online',  onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  // ── Nettoyage du timer au démontage ───────────────────────────────────────
  useEffect(() => {
    return () => { if (autoResetRef.current) clearTimeout(autoResetRef.current) }
  }, [])

  // ─────────────────────────────────────────────────────────────────────────
  // Appel API
  // ─────────────────────────────────────────────────────────────────────────

  const callVerifyAPI = useCallback(async (qrPayload: string) => {
    setNetworkErr(null)
    setPhase('loading')

    try {
      const res = await fetch('/api/tickets/verify', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        // La session JWT est envoyée automatiquement via le cookie httpOnly
        credentials: 'same-origin',
        body: JSON.stringify({ qrPayload }),
      })

      const data: VerifyResponse = await res.json()
      setResult(data)

      // Mapper status → phase
      const nextPhase: ScanPhase =
        data.status === 'VALID'        ? 'valid'        :
        data.status === 'ALREADY_USED' ? 'already_used' : 'invalid'

      setPhase(nextPhase)
      setScanCount((n) => n + (data.status === 'VALID' ? 1 : 0))

      // Retour haptique (mobile)
      triggerVibration(data.status)

      // Reset automatique vers scanning
      autoResetRef.current = setTimeout(() => {
        resetToScanning()
      }, AUTO_RESET_MS)

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur réseau'
      setNetworkErr(msg)
      setPhase('invalid')
      setResult({ status: 'INVALID', code: 'NETWORK_ERROR', message: `Erreur réseau : ${msg}` })
      autoResetRef.current = setTimeout(() => resetToScanning(), AUTO_RESET_MS)
    } finally {
      processingRef.current = false
    }
  }, [])

  // ─────────────────────────────────────────────────────────────────────────
  // Callback du scanner QR
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Appelé par @yudiel/react-qr-scanner à chaque QR détecté.
   * detectedCodes : IDetectedBarcode[] — on prend le premier résultat.
   */
  const handleScan = useCallback((detectedCodes: { rawValue: string }[]) => {
    if (!detectedCodes.length)   return   // Rien détecté
    if (processingRef.current)   return   // Scan déjà en cours
    if (phase !== 'scanning')    return   // Mauvaise phase

    const raw = detectedCodes[0].rawValue

    // Anti-doublon : même QR que le dernier → ignore
    if (raw === lastQRRef.current) return
    lastQRRef.current     = raw
    processingRef.current = true

    callVerifyAPI(raw)
  }, [phase, callVerifyAPI])

  // ─────────────────────────────────────────────────────────────────────────
  // Actions utilisateur
  // ─────────────────────────────────────────────────────────────────────────

  function startScanning() {
    lastQRRef.current     = ''
    processingRef.current = false
    setResult(null)
    setNetworkErr(null)
    setPhase('scanning')
  }

  function resetToScanning() {
    if (autoResetRef.current) clearTimeout(autoResetRef.current)
    lastQRRef.current     = ''
    processingRef.current = false
    setResult(null)
    setNetworkErr(null)
    setShowManual(false)
    setPhase('scanning')
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    const val = manualInput.trim()
    if (!val || processingRef.current) return
    processingRef.current = true
    setManualInput('')
    callVerifyAPI(val)
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Rendu
  // ─────────────────────────────────────────────────────────────────────────

  const cfg = PHASE_CONFIG[phase]
  const isResultPhase = ['valid', 'already_used', 'invalid'].includes(phase)

  return (
    <div style={{
      minHeight: '100dvh',
      background: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 100%)',
      color: '#f8fafc',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      overflowX: 'hidden',
    }}>

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <header style={{
        padding: '1rem 1.25rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        flexShrink: 0,
      }}>
        <div>
          <h1 style={{ fontSize: '1.125rem', fontWeight: 800, margin: 0 }}>BilletRCA</h1>
          <p style={{ fontSize: '0.7rem', color: '#64748b', margin: 0 }}>Scanner — Contrôleur</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          {/* Indicateur réseau */}
          <span style={{
            display: 'flex', alignItems: 'center', gap: '0.3rem',
            fontSize: '0.7rem', color: isOnline ? '#34d399' : '#f87171',
            background: 'rgba(255,255,255,0.06)',
            padding: '0.25rem 0.6rem', borderRadius: 999,
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%',
              background: isOnline ? '#34d399' : '#f87171',
            }} />
            {isOnline ? 'En ligne' : 'Hors-ligne'}
          </span>
          {/* Compteur de scans validés */}
          {scanCount > 0 && (
            <span style={{
              background: '#10b981', color: '#fff',
              fontSize: '0.7rem', fontWeight: 700,
              padding: '0.25rem 0.625rem', borderRadius: 999,
            }}>
              {scanCount} validé{scanCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </header>

      {/* ── Corps principal ───────────────────────────────────────────────── */}
      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '1.25rem 1rem 1.5rem',
        gap: '1rem',
        maxWidth: 480,
        width: '100%',
        margin: '0 auto',
      }}>

        {/* ─── Bannière de statut ──────────────────────────────────────────── */}
        <StatusBanner phase={phase} result={result} cfg={cfg} />

        {/* ─── Zone caméra / viewfinder ────────────────────────────────────── */}
        <div style={{
          width: '100%',
          borderRadius: 20,
          overflow: 'hidden',
          border: `2px solid ${cfg.border}`,
          background: '#0f172a',
          aspectRatio: '1 / 1',
          maxHeight: 360,
          position: 'relative',
          transition: 'border-color 0.3s',
          flexShrink: 0,
        }}>
          {phase === 'scanning' && (
            <Scanner
              onScan={handleScan}
              onError={(err) => {
                console.error('[Scanner]', err)
                setPhase('camera_error')
                setShowManual(true)
              }}
              styles={{
                container: { width: '100%', height: '100%', padding: 0 },
                video:     { width: '100%', height: '100%', objectFit: 'cover' },
              }}
              components={{ torch: true }}
              scanDelay={600}
            />
          )}

          {phase !== 'scanning' && (
            <CameraPlaceholder phase={phase} label={
              phase === 'idle'         ? 'Appuyez sur Démarrer'       :
              phase === 'loading'      ? 'Analyse en cours…'           :
              phase === 'camera_error' ? 'Accès caméra refusé'         :
              undefined
            } />
          )}

          {/* Ligne de scan animée (visible uniquement en 'scanning') */}
          {phase === 'scanning' && (
            <div style={{
              position: 'absolute', inset: 0, pointerEvents: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <ScanLine />
              <Corners />
            </div>
          )}

          {/* Overlay de chargement */}
          {phase === 'loading' && (
            <div style={{
              position: 'absolute', inset: 0,
              background: 'rgba(15,23,42,0.82)',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
            }}>
              <Spinner />
              <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Vérification du billet…</p>
            </div>
          )}
        </div>

        {/* ─── Carte d'informations résultat ──────────────────────────────── */}
        {isResultPhase && result && (
          <ResultCard result={result} phase={phase} />
        )}

        {/* ─── Boutons d'action ───────────────────────────────────────────── */}
        <ActionButtons
          phase={phase}
          showManual={showManual}
          manualInput={manualInput}
          isOnline={isOnline}
          onStart={startScanning}
          onReset={resetToScanning}
          onToggleManual={() => setShowManual((v) => !v)}
          onManualChange={setManualInput}
          onManualSubmit={handleManualSubmit}
        />

        {/* Erreur réseau */}
        {networkErr && (
          <p style={{
            color: '#f87171', fontSize: '0.75rem', textAlign: 'center',
            background: 'rgba(239,68,68,0.1)', padding: '0.5rem 1rem',
            borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)',
          }}>
            ⚠️ {networkErr}
          </p>
        )}
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer style={{
        textAlign: 'center', padding: '0.75rem',
        color: '#334155', fontSize: '0.7rem', flexShrink: 0,
      }}>
        BilletRCA v1.0 · Mode hors-ligne disponible
      </footer>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Sous-composants
// ─────────────────────────────────────────────────────────────────────────────

// ── Bannière de statut ────────────────────────────────────────────────────────

function StatusBanner({ phase, result, cfg }: {
  phase:  ScanPhase
  result: VerifyResponse | null
  cfg:    typeof PHASE_CONFIG[ScanPhase]
}) {
  return (
    <div style={{
      width: '100%',
      background: cfg.bg,
      border: `2px solid ${cfg.border}`,
      borderRadius: 16,
      padding: '1rem 1.25rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.875rem',
      transition: 'all 0.3s ease',
      minHeight: 72,
      flexShrink: 0,
    }}>
      <span style={{ fontSize: '1.75rem', lineHeight: 1, flexShrink: 0 }}>{cfg.icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 800, fontSize: '0.875rem', margin: 0, letterSpacing: '0.05em' }}>
          {cfg.label}
        </p>
        {result?.message && (
          <p style={{
            fontSize: '0.78rem', color: 'rgba(255,255,255,0.75)',
            margin: '0.2rem 0 0', lineHeight: 1.4,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {result.message}
          </p>
        )}
        {phase === 'scanning' && (
          <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '0.2rem 0 0' }}>
            Placez un QR code dans le cadre
          </p>
        )}
      </div>
    </div>
  )
}

// ── Carte résultat ────────────────────────────────────────────────────────────

function ResultCard({ result, phase }: { result: VerifyResponse; phase: ScanPhase }) {
  const accentColor =
    phase === 'valid'        ? '#10b981' :
    phase === 'already_used' ? '#f59e0b' : '#ef4444'

  return (
    <div style={{
      width: '100%',
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.09)',
      borderRadius: 16,
      overflow: 'hidden',
      flexShrink: 0,
    }}>
      {/* Bande colorée top */}
      <div style={{ height: 4, background: accentColor }} />

      <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

        {/* Porteur */}
        {result.holder && (
          <Row
            icon="👤"
            label="Porteur"
            value={result.holder.name}
            sub={result.holder.phone}
          />
        )}

        {/* Événement */}
        {result.eventInfo && (
          <Row
            icon="🎭"
            label="Événement"
            value={result.eventInfo.title}
            sub={`${fmtDate(result.eventInfo.date)} · ${result.eventInfo.location}`}
          />
        )}

        {/* Catégorie */}
        {result.category && (
          <Row
            icon="🎟️"
            label="Catégorie"
            value={result.category.name}
            dot={result.category.color ?? undefined}
          />
        )}

        {/* Scanné à */}
        {result.scannedAt && (
          <Row
            icon="🕐"
            label={phase === 'already_used' ? 'Scanné le' : 'Validé le'}
            value={fmtDateTime(result.scannedAt)}
            highlight={phase === 'already_used'}
          />
        )}

        {/* Code technique (discret) */}
        <p style={{ margin: 0, fontSize: '0.65rem', color: '#475569', textAlign: 'right' }}>
          code: {result.code}
        </p>
      </div>
    </div>
  )
}

function Row({ icon, label, value, sub, dot, highlight }: {
  icon:       string
  label:      string
  value:      string
  sub?:       string
  dot?:       string
  highlight?: boolean
}) {
  return (
    <div style={{ display: 'flex', gap: '0.625rem', alignItems: 'flex-start' }}>
      <span style={{ fontSize: '1rem', width: 22, flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}
        </p>
        <p style={{
          margin: '0.1rem 0 0', fontWeight: 600, fontSize: '0.875rem',
          color: highlight ? '#fbbf24' : '#f1f5f9',
          display: 'flex', alignItems: 'center', gap: '0.4rem',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {dot && <span style={{ width: 10, height: 10, borderRadius: '50%', background: dot, flexShrink: 0 }} />}
          {value}
        </p>
        {sub && <p style={{ margin: '0.1rem 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>{sub}</p>}
      </div>
    </div>
  )
}

// ── Boutons d'action ──────────────────────────────────────────────────────────

function ActionButtons({
  phase, showManual, manualInput, isOnline,
  onStart, onReset, onToggleManual, onManualChange, onManualSubmit,
}: {
  phase:          ScanPhase
  showManual:     boolean
  manualInput:    string
  isOnline:       boolean
  onStart:        () => void
  onReset:        () => void
  onToggleManual: () => void
  onManualChange: (v: string) => void
  onManualSubmit: (e: React.FormEvent) => void
}) {
  const isResultPhase = ['valid', 'already_used', 'invalid'].includes(phase)

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>

      {/* Démarrer / Nouveau scan */}
      {phase === 'idle' && (
        <Btn onClick={onStart} color="var(--rca-blue)" disabled={!isOnline}>
          📷 Démarrer le scanner
        </Btn>
      )}

      {isResultPhase && (
        <Btn onClick={onReset} color="var(--rca-blue)">
          🔄 Nouveau scan
        </Btn>
      )}

      {phase === 'camera_error' && (
        <p style={{ color: '#94a3b8', fontSize: '0.8rem', textAlign: 'center', margin: 0 }}>
          Autorisez l'accès à la caméra dans les paramètres de votre navigateur.
        </p>
      )}

      {/* Bouton saisie manuelle (toujours visible sauf loading) */}
      {phase !== 'loading' && (
        <button
          onClick={onToggleManual}
          style={{
            padding: '0.625rem', background: 'transparent',
            color: '#64748b', border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 10, fontSize: '0.8rem', cursor: 'pointer',
            transition: 'color 0.2s',
          }}
        >
          {showManual ? '▲ Masquer la saisie' : '⌨️ Saisie manuelle du code QR'}
        </button>
      )}

      {/* Zone de saisie manuelle */}
      {showManual && (
        <form onSubmit={onManualSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <textarea
            value={manualInput}
            onChange={(e) => onManualChange(e.target.value)}
            placeholder={'Collez le contenu JSON du QR code :\n{"qr":"...","id":"...","ev":"...","v":1}'}
            rows={3}
            style={{
              width: '100%', padding: '0.75rem',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 10, color: '#e2e8f0',
              fontSize: '0.75rem', fontFamily: 'monospace',
              resize: 'vertical', lineHeight: 1.5,
            }}
          />
          <Btn type="submit" color="#6366f1" disabled={!manualInput.trim()}>
            ✓ Valider ce code
          </Btn>
        </form>
      )}
    </div>
  )
}

// ── Bouton générique ──────────────────────────────────────────────────────────

function Btn({ children, onClick, color, disabled, type = 'button' }: {
  children: React.ReactNode
  onClick?: () => void
  color:    string
  disabled?: boolean
  type?:    'button' | 'submit'
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '0.875rem',
        background: disabled ? '#1e293b' : color,
        color: disabled ? '#475569' : '#fff',
        border: 'none', borderRadius: 12,
        fontSize: '0.9375rem', fontWeight: 700,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'opacity 0.2s, transform 0.1s',
        letterSpacing: '0.02em',
      }}
    >
      {children}
    </button>
  )
}

// ── Placeholder caméra ────────────────────────────────────────────────────────

function CameraPlaceholder({ label, phase }: { label?: string; phase?: ScanPhase }) {
  const icon =
    phase === 'valid'        ? '✅' :
    phase === 'already_used' ? '⚠️' :
    phase === 'invalid'      ? '❌' :
    phase === 'camera_error' ? '⛔' : '📷'

  return (
    <div style={{
      width: '100%', height: '100%', minHeight: 200,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      gap: '0.75rem',
    }}>
      <span style={{ fontSize: '3.5rem', lineHeight: 1 }}>{icon}</span>
      {label && (
        <p style={{ color: '#475569', fontSize: '0.8rem', margin: 0, textAlign: 'center' }}>
          {label}
        </p>
      )}
    </div>
  )
}

// ── Ligne de scan animée ──────────────────────────────────────────────────────

function ScanLine() {
  return (
    <>
      <style>{`
        @keyframes scan {
          0%   { transform: translateY(-120px); opacity: 0.9; }
          50%  { opacity: 1; }
          100% { transform: translateY(120px);  opacity: 0.9; }
        }
      `}</style>
      <div style={{
        position: 'absolute',
        left: '8%', right: '8%',
        height: 2,
        background: 'linear-gradient(90deg, transparent, #38bdf8, transparent)',
        borderRadius: 2,
        animation: 'scan 2s ease-in-out infinite alternate',
        boxShadow: '0 0 8px #38bdf8',
        pointerEvents: 'none',
      }} />
    </>
  )
}

// ── Coins du viseur ───────────────────────────────────────────────────────────

function Corners() {
  const style: React.CSSProperties = {
    position: 'absolute',
    width: 28, height: 28,
    borderColor: '#38bdf8',
    borderStyle: 'solid',
  }
  return (
    <>
      <div style={{ ...style, top: '12%',  left: '12%',  borderWidth: '3px 0 0 3px', borderRadius: '4px 0 0 0' }} />
      <div style={{ ...style, top: '12%',  right: '12%', borderWidth: '3px 3px 0 0', borderRadius: '0 4px 0 0' }} />
      <div style={{ ...style, bottom: '12%', left: '12%',  borderWidth: '0 0 3px 3px', borderRadius: '0 0 0 4px' }} />
      <div style={{ ...style, bottom: '12%', right: '12%', borderWidth: '0 3px 3px 0', borderRadius: '0 0 4px 0' }} />
    </>
  )
}

// ── Spinner ───────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
      <div style={{
        width: 36, height: 36,
        border: '3px solid rgba(99,102,241,0.3)',
        borderTopColor: '#6366f1',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }} />
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Retour haptique selon le résultat du scan */
function triggerVibration(status: VerifyResponse['status']) {
  if (!('vibrate' in navigator)) return
  if (status === 'VALID')        navigator.vibrate([80])           // Court : succès
  else if (status === 'ALREADY_USED') navigator.vibrate([80, 60, 80]) // Double : attention
  else                           navigator.vibrate([200, 100, 200])   // Long-pause-long : erreur
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short',
  })
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}
