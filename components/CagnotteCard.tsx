import Link from 'next/link'
import ProgressBar from './ProgressBar'

interface Props {
  reference: string
  title: string
  organizer: string
  imageUrl: string | null
  goal: number | null
  collected: number
  donors: number
  daysLeft: number | null
  tilt?: number
}

/** Une cagnotte présentée comme un avis de collecte punaisé au mur. */
export default function CagnotteCard({ reference, title, organizer, imageUrl, goal, collected, donors, daysLeft, tilt = 0 }: Props) {
  const pct = goal ? Math.min(100, Math.round((collected / goal) * 100)) : null
  return (
    <Link href={`/cagnottes/${reference}`} className="tape" style={{ display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'var(--ink)', background: 'var(--paper-light)', border: '2px solid var(--ink)', transform: `rotate(${tilt}deg)`, boxShadow: '3px 4px 0 rgba(29,26,22,.18)' }}>
      <div style={{ position: 'relative', height: 150, borderBottom: '2px solid var(--ink)', overflow: 'hidden', background: 'var(--rca-green)' }}>
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'contrast(1.1) saturate(.85)' }} />
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--rca-yellow)', backgroundImage: 'repeating-linear-gradient(45deg, transparent 0 14px, rgba(0,0,0,.08) 14px 28px)' }}>
            <span className="poster-title" style={{ fontSize: '2.4rem', textAlign: 'center' }}>Avis de<br />collecte</span>
          </div>
        )}
        <span className="stamp" style={{ position: 'absolute', top: 10, right: 10, background: 'var(--paper-light)', color: 'var(--rca-red)' }}>
          {daysLeft === null ? 'En cours' : daysLeft === 0 ? 'Dernier jour' : `J-${daysLeft}`}
        </span>
      </div>
      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
        <h3 className="poster-title" style={{ fontSize: '1.35rem' }}>{title}</h3>
        <p className="mono" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>par {organizer} · {reference}</p>
        <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
          <ProgressBar collected={collected} goal={goal} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem' }}>
            <span><strong className="poster-title" style={{ fontSize: '1.3rem' }}>{collected.toLocaleString('fr-FR')}</strong> <span className="mono" style={{ fontSize: '0.75rem' }}>F CFA</span></span>
            <span className="mono" style={{ fontSize: '0.75rem' }}>{pct !== null ? `${pct} % · ` : ''}{donors} don{donors > 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>
    </Link>
  )
}
