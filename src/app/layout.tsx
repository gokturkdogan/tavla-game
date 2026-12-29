import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { brand } from '@/brand'
import { ortak } from '@/i18n/messages/ortak'
import { getRequestLocale } from '@/server/request-locale'
import { LocaleProvider } from '@/ui/locale-provider'
import { AppAgent } from '@/ui/pwa/app-agent'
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
  return {
    title: baslik,
    description: aciklama,
    applicationName: brand.name,
    // Ana ekrandan açılınca içerik durum çubuğunun altına uzanır, güvenli kenarları ekranlar kendisi bırakır.
    appleWebApp: { capable: true, title: brand.name, statusBarStyle: 'black-translucent' },
    // Next yalnız yeni adı yazar, eski iOS sürümleri bu adı arar.
    other: { 'apple-mobile-web-app-capable': 'yes' },
    // Davet kodu ve süre, telefon numarası sanılıp bağlantıya çevrilmesin.
    formatDetection: { telephone: false },
  }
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
        <AppAgent />
      </body>
    </html>
  )
}
