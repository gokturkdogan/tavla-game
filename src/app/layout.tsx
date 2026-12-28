import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { messages } from '@/i18n/messages'
import { getRequestLocale } from '@/server/request-locale'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = messages[await getRequestLocale()]
  return { title, description }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14231f',
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await getRequestLocale()}>
      <body>{children}</body>
    </html>
  )
}
