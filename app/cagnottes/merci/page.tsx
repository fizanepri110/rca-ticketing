import { Suspense } from 'react'
import SiteNav from '@/components/SiteNav'
import SiteFooter from '@/components/SiteFooter'
import MerciStatus from './MerciStatus'

export const metadata = { title: 'Merci pour votre don' }

export default function MerciPage() {
  return (
    <div style={{ minHeight: '100vh' }}>
      <SiteNav />
      <main style={{ maxWidth: 560, margin: '0 auto', padding: '3.5rem 1rem 0', textAlign: 'center' }}>
        <Suspense fallback={<p>Chargement…</p>}>
          <MerciStatus />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
