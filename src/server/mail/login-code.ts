import 'server-only'
import { brand } from '@/brand'
import { format } from '@/i18n/catalog'
import type { Locale } from '@/i18n/locale'
import { eposta } from '@/i18n/messages/eposta'
import { ortak } from '@/i18n/messages/ortak'
import { loginPolicy } from '@/login-policy'

export type Mail = { readonly to: string; readonly subject: string; readonly html: string; readonly text: string }

/** Gövdedeki `cid:` adresi. Logo iletinin içinde gider, posta kutusu hiçbir sunucuya istek atmaz. */
export const logoCid = 'logo@tavla'

const { ceviz, petrol, sedef, pirinc, kiremit } = brand.colors
const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif"
const serif = "Georgia,'Times New Roman',serif"

/** Tahtanın haneleri. Görsel değil kenarlık çizimidir. Sığmayanlar alt satıra iner ve gizlenir, şerit her genişliği doldurur. */
const points = Array.from({ length: 35 }, (_, i) =>
  `<span style="display:inline-block;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-bottom:26px solid ${i % 2 ? pirinc : kiremit}"></span>`).join('')

/**
 * Kod yalnız rakamdır ve metinler katalogdan gelir, bu yüzden HTML kaçışı gerekmez.
 * Posta programları dış biçimi ve esnek yerleşimi atar: iskelet tablodur, biçim satır içidir. Gölge ve geçiş
 * desteklenmezse kenarlıklar kabartmayı yine taşır. Kod tek parça metindir, dokununca bütün kopyalanır.
 */
export function loginCodeMail(to: string, code: string, locale: Locale): Mail {
  const texts = eposta[locale]
  const duration = format(locale, texts.sure, { sayi: loginPolicy.codeSeconds / 60 })
  const table = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"'
  return {
    to,
    subject: format(locale, texts.konu, { kod: code }),
    text: [texts.baslik, code, texts.yonerge, duration, texts.uyari, brand.name].join('\n\n'),
    html: `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<title>${texts.baslik}</title>
</head>
<body style="margin:0;padding:0;background:${sedef};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;color:${sedef}">${duration}</div>
<table ${table} style="background:${sedef}"><tr><td align="center" style="padding:28px 12px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table ${table} style="max-width:560px;border-collapse:separate;background:${ceviz};background-image:linear-gradient(160deg,#6b4232,${ceviz} 45%,#321c14);border-radius:22px;box-shadow:0 22px 44px rgba(50,28,20,.34),inset 0 1px 0 rgba(255,255,255,.22)"><tr><td style="padding:10px">
<table ${table} style="border-collapse:separate;background:#fcf6e8;border:2px solid ${pirinc};border-radius:14px;overflow:hidden">
<tr><td align="center" style="background:${petrol};border-radius:12px 12px 0 0;font-size:0;line-height:0">
<img src="cid:${logoCid}" alt="${brand.name}" width="532" style="display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:12px 12px 0 0;color:${sedef};font:600 56px/2.6 ${serif};text-align:center">
</td></tr>
<tr><td align="center" style="border-top:2px solid ${pirinc};padding:30px 18px 28px;color:${ceviz};font:16px/1.55 ${sans}">
<h1 style="margin:0 0 6px;color:${petrol};font:600 25px/1.25 ${serif}">${texts.baslik}</h1>
<p style="margin:0 auto 22px;max-width:420px">${texts.yonerge}</p>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;border-collapse:separate"><tr><td align="center" style="background:${petrol};background-image:linear-gradient(#1f5054,${petrol});border:2px solid ${pirinc};border-bottom:7px solid #8f6c37;border-radius:16px;box-shadow:0 12px 22px rgba(16,46,48,.32),inset 0 2px 0 rgba(255,255,255,.18);padding:14px 12px 14px 20px;color:${sedef};font:700 38px/1.2 ${sans};letter-spacing:8px;text-shadow:0 3px 0 rgba(0,0,0,.45);white-space:nowrap">${code}</td></tr></table>
<p style="margin:24px auto 0;max-width:440px;font-weight:600">${duration}</p>
<p style="margin:10px auto 0;max-width:380px;font-size:14px">${texts.uyari}</p>
</td></tr>
<tr><td align="center" style="background:${petrol};border-top:2px solid ${pirinc};border-radius:0 0 12px 12px;padding:16px 4px 0;color:${sedef};font:14px/1.4 ${sans}">
<span style="font:600 20px/1.2 ${serif}">${brand.name}</span><br>${ortak[locale].aciklama}
<!--[if !mso]><!--><div aria-hidden="true" style="margin-top:14px;height:26px;overflow:hidden;font-size:0;line-height:0">${points}</div><!--<![endif]-->
</td></tr>
</table>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`,
  }
}
