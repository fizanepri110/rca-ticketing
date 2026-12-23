/** Barre de progression d'une cagnotte (collecté / objectif). */
export default function ProgressBar({ collected, goal, height = 10 }: { collected: number; goal: number | null; height?: number }) {
  const pct = goal && goal > 0 ? Math.min(100, Math.round((collected / goal) * 100)) : 0
  return (
    <div
      role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
      style={{ background: 'var(--secondary)', borderRadius: 999, height, overflow: 'hidden' }}
    >
      <div style={{ width: `${pct}%`, height: '100%', background: '#16a34a', borderRadius: 999, transition: 'width 0.3s' }} />
    </div>
  )
}
