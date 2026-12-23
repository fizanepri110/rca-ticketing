import Link from 'next/link'

interface Props {
  id: string
  title: string
  date: Date
  location: string
  organizer: string
  minPrice: number | null
  imageUrl?: string | null
}

const MONTHS = ['JAN', 'FÉV', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC']

/** Un événement présenté comme un vrai billet papier, avec son talon. */
export default function EventTicket({ id, title, date, location, organizer, minPrice, imageUrl }: Props) {
  const d = new Date(date)
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Bangui' })
  const weekday = d.toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'Africa/Bangui' })
  const serial = id.slice(-6).toUpperCase()

  return (
    <Link href={`/events/${id}`} className="ticket" style={{ minHeight: 170 }}>
      {/* Date, façon calendrier imprimé */}
      <div style={{ flex: '0 0 92px', borderRight: '2px solid var(--ink)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--rca-blue)', color: '#fff', padding: '0.75rem 0.25rem' }}>
        <span className="poster-kicker" style={{ fontSize: '0.65rem' }}>{weekday.slice(0, 3)}</span>
        <span className="poster-title" style={{ fontSize: '3rem' }}>{d.getDate()}</span>
        <span className="poster-title" style={{ fontSize: '1.1rem', color: 'var(--rca-yellow)' }}>{MONTHS[d.getMonth()]}</span>
      </div>

      <div style={{ flex: 1, padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', minWidth: 0, position: 'relative', overflow: 'hidden' }}>
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.12, filter: 'grayscale(1) contrast(1.4)' }} />
        )}
        <span className="poster-kicker" style={{ fontSize: '0.65rem', color: 'var(--rca-red)', position: 'relative' }}>Entrée · {time}</span>
        <h3 className="poster-title" style={{ fontSize: '1.55rem', position: 'relative', overflowWrap: 'anywhere' }}>{title}</h3>
        <p style={{ fontSize: '0.9rem', position: 'relative' }}>📍 {location}</p>
        <p className="mono" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: 'auto', position: 'relative' }}>Organisé par {organizer}</p>
      </div>

      <div className="ticket-stub">
        <span className="poster-kicker" style={{ fontSize: '0.6rem' }}>dès</span>
        <span className="poster-title" style={{ fontSize: minPrice === null ? '1.4rem' : '1.6rem' }}>
          {minPrice === null ? 'Gratuit' : minPrice.toLocaleString('fr-FR')}
        </span>
        {minPrice !== null && <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700 }}>F CFA</span>}
        <span className="mono" style={{ fontSize: '0.65rem', marginTop: '0.4rem', letterSpacing: '0.1em' }}>N° {serial}</span>
      </div>
    </Link>
  )
}
