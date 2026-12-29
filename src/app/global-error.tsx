'use client'

import { defaultLocale, locales } from '@/i18n/locale'
import { sayfa } from '@/i18n/messages/sayfa'
import { Button } from '@/ui/button'
import './globals.css'

/** Kök düzen de açılamadıysa dil bilinmez, metin iki dilde yazılır. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang={defaultLocale}>
      <body>
        {locales.map(locale => (
          <main key={locale} lang={locale}>
            <h1>{sayfa[locale].acilmadi}</h1>
            <p>{sayfa[locale].acilmadiMetin}</p>
            <Button tone="ana" onClick={retry}>{sayfa[locale].tekrarDene}</Button>
          </main>
        ))}
      </body>
    </html>
  )
}
