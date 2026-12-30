import 'server-only'
import { brand } from '@/brand'
import { format } from '@/i18n/catalog'
import type { Locale } from '@/i18n/locale'
import { eposta } from '@/i18n/messages/eposta'
import { loginPolicy } from '@/login-policy'
import { letter, sans, type Mail } from './letter'

/** Kod yalnız rakamdır, HTML kaçışı gerekmez. Tek parça metindir, dokununca bütün kopyalanır. */
export function loginCodeMail(to: string, code: string, locale: Locale): Mail {
  const texts = eposta[locale]
  const duration = format(locale, texts.sure, { sayi: loginPolicy.codeSeconds / 60 })
  return {
    to,
    subject: format(locale, texts.konu, { kod: code }),
    text: [texts.baslik, code, texts.yonerge, duration, texts.uyari, brand.name].join('\n\n'),
    html: letter({
      locale, title: texts.baslik, preview: duration, intro: texts.yonerge, strong: duration, small: texts.uyari,
      plate: code, plateStyle: `padding:14px 12px 14px 20px;font:700 38px/1.2 ${sans};letter-spacing:8px;white-space:nowrap`,
    }),
  }
}
