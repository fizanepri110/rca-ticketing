/**
 * Thermomètre de collecte, comme ceux qu'on dessinait à la main
 * sur les affiches de quête des églises et des associations.
 */
export default function Thermometer({ collected, goal }: { collected: number; goal: number | null }) {
  const pct = goal && goal > 0 ? Math.min(100, (collected / goal) * 100) : 0
  const marks = [100, 75, 50, 25]
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.5rem', height: 230, width: 120, flexShrink: 0 }} aria-hidden="true">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 44 }}>
        <div style={{ position: 'relative', flex: 1, width: 24, border: '3px solid var(--ink)', borderBottom: 'none', borderRadius: '12px 12px 0 0', background: '#fffdf6', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${pct}%`, background: 'var(--rca-red)', transition: 'height .6s' }} />
        </div>
        <div style={{ width: 44, height: 44, borderRadius: '50%', border: '3px solid var(--ink)', background: 'var(--rca-red)', marginTop: -4 }} />
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          {marks.map((m) => (
            <span key={m} className="mono" style={{ position: 'absolute', top: `${100 - m}%`, left: 0, fontSize: '0.72rem', borderTop: '2px solid var(--ink)', paddingTop: 1, whiteSpace: 'nowrap' }}>
              {goal ? Math.round((goal * m) / 100).toLocaleString('fr-FR') : `${m} %`}
            </span>
          ))}
        </div>
        <div style={{ height: 40 }} />
      </div>
    </div>
  )
}
