import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { brand } from '@/brand'
import { messages } from '@/i18n/messages'
import { getRequestLocale } from '@/server/request-locale'
import './globals.css'

const body = localFont({ src: './fonts/onest-400-700.woff2', weight: '400 700', variable: '--font-onest' })
const heading = localFont({
  src: './fonts/cormorant-600.woff2',
  weight: '600',
  variable: '--font-cormorant',
  adjustFontFallback: 'Times New Roman',
})

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = messages[await getRequestLocale()]
  return { title, description }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: brand.colors.petrol,
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await getRequestLocale()} className={`${body.variable} ${heading.variable}`}>
      <body>{children}</body>
    </html>
  )
}
