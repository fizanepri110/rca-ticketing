import { Suspense } from 'react'
import SiteNav from '@/components/SiteNav'
import MerciStatus from './MerciStatus'

export const metadata = { title: 'Merci pour votre don' }

export default function MerciPage() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      <SiteNav />
      <main style={{ maxWidth: 560, margin: '0 auto', padding: '4rem 1rem', textAlign: 'center' }}>
        <Suspense fallback={<p>Chargement…</p>}>
          <MerciStatus />
        </Suspense>
      </main>
    </div>
  )
}
