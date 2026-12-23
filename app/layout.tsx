import type { Metadata } from 'next'
import { Anton, Libre_Franklin, Courier_Prime } from 'next/font/google'
import './globals.css'

// Anton : titres d'affiche · Libre Franklin : texte courant (typo de presse)
// Courier Prime : numéros de billets, tampons, références (machine à écrire)
const display = Anton({ variable: '--font-display', weight: '400', subsets: ['latin'] })
const body = Libre_Franklin({ variable: '--font-body', subsets: ['latin'] })
const mono = Courier_Prime({ variable: '--font-mono', weight: ['400', '700'], subsets: ['latin'] })

export const metadata: Metadata = {
  title: {
    default: 'BilletRCA – Billets et cagnottes en Centrafrique',
    template: '%s | BilletRCA',
  },
  description:
    'Achetez vos billets d\'événements et soutenez des cagnottes en Centrafrique. Paiement par Orange Money et Moov Money.',
  keywords: ['billetterie', 'cagnotte', 'centrafrique', 'RCA', 'Bangui', 'événement', 'Orange Money', 'Moov Money'],
  openGraph: {
    title: 'BilletRCA',
    description: 'Billets et cagnottes en République Centrafricaine',
    locale: 'fr_FR',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${display.variable} ${body.variable} ${mono.variable}`}>
        {children}
      </body>
    </html>
  )
}
