import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

export const metadata: Metadata = {
  title: {
    default: 'BilletRCA – Billetterie Digitale en Centrafrique',
    template: '%s | BilletRCA',
  },
  description:
    'Achetez et validez vos billets d\'événements en Centrafrique. Paiement par Orange Money et Moov Money.',
  keywords: ['billetterie', 'centrafrique', 'RCA', 'événement', 'Orange Money', 'Moov Money'],
  openGraph: {
    title: 'BilletRCA',
    description: 'La plateforme de billetterie digitale de la République Centrafricaine',
    locale: 'fr_FR',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        {children}
      </body>
    </html>
  )
}
