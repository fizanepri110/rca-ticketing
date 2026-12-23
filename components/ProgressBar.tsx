/** Jauge d'une cagnotte (collecté / objectif), dessinée comme une règle graduée. */
export default function ProgressBar({ collected, goal, height = 14 }: { collected: number; goal: number | null; height?: number }) {
  const pct = goal && goal > 0 ? Math.min(100, Math.round((collected / goal) * 100)) : 0
  return (
    <div
      role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
      style={{
        position: 'relative', height, border: '2px solid var(--ink)', background: '#fffdf6',
        backgroundImage: 'repeating-linear-gradient(to right, transparent 0 calc(10% - 1px), rgba(29,26,22,.35) calc(10% - 1px) 10%)',
      }}
    >
      <div style={{
        width: `${pct}%`, height: '100%', background: 'var(--rca-green)',
        backgroundImage: 'repeating-linear-gradient(-45deg, transparent 0 6px, rgba(255,255,255,.18) 6px 12px)',
        borderRight: pct > 0 && pct < 100 ? '2px solid var(--ink)' : undefined,
      }} />
    </div>
  )
}
