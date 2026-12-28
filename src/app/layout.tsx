import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { brand } from '@/brand'
import { ortak } from '@/i18n/messages/ortak'
import { getRequestLocale } from '@/server/request-locale'
import { LocaleProvider } from '@/ui/locale-provider'
import './globals.css'

const body = localFont({ src: './fonts/onest-400-700.woff2', weight: '400 700', variable: '--font-onest' })
const heading = localFont({
  src: './fonts/cormorant-600.woff2',
  weight: '600',
  variable: '--font-cormorant',
  adjustFontFallback: 'Times New Roman',
})

export async function generateMetadata(): Promise<Metadata> {
  const { baslik, aciklama } = ortak[await getRequestLocale()]
  return { title: baslik, description: aciklama }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: brand.colors.petrol,
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getRequestLocale()
  return (
    <html lang={locale} className={`${body.variable} ${heading.variable}`}>
      <body>
        <LocaleProvider initialLocale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  )
}
