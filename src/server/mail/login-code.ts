import 'server-only'
import { brand } from '@/brand'
import { format } from '@/i18n/catalog'
import type { Locale } from '@/i18n/locale'
import { eposta } from '@/i18n/messages/eposta'
import { loginPolicy } from '@/login-policy'

export type Mail = { readonly to: string; readonly subject: string; readonly html: string; readonly text: string }

/** Kod yalnız rakamdır ve metinler katalogdan gelir, bu yüzden HTML kaçışı gerekmez. */
export function loginCodeMail(to: string, code: string, locale: Locale): Mail {
  const texts = eposta[locale]
  const duration = format(locale, texts.sure, { sayi: loginPolicy.codeSeconds / 60 })
  const { ceviz, sedef, petrol } = brand.colors
  return {
    to,
    subject: format(locale, texts.konu, { kod: code }),
    text: [texts.baslik, code, duration, texts.uyari, brand.name].join('\n\n'),
    html: `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${texts.baslik}</title></head>
<body style="margin:0;padding:24px 16px;background:${sedef};color:${ceviz};font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<div style="max-width:440px;margin:0 auto">
<p style="margin:0 0 24px;color:${petrol};font-weight:700">${brand.name}</p>
<h1 style="margin:0 0 8px;font-size:20px">${texts.baslik}</h1>
<p style="margin:0 0 16px;color:${petrol};font-size:36px;font-weight:700;letter-spacing:6px">${code}</p>
<p style="margin:0 0 12px">${duration}</p>
<p style="margin:0;font-size:14px">${texts.uyari}</p>
</div>
</body>
</html>`,
  }
}
