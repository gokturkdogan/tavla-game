import 'server-only'
import { brand } from '@/brand'
import { format } from '@/i18n/catalog'
import type { Locale } from '@/i18n/locale'
import { eposta } from '@/i18n/messages/eposta'
import { escapeHtml, letter, serif, type Mail } from './letter'

/** `name` isteyen oyuncunun görünen adıdır, e-postası hiçbir yerde geçmez. Dil alıcınındır. */
export function friendRequestMail(to: string, name: string, locale: Locale): Mail {
  const { istekKonu, istekBaslik, istekGiris, istekYol, istekUyari } = eposta[locale]
  return {
    to,
    subject: format(locale, istekKonu, { ad: name }),
    text: [istekBaslik, istekGiris, name, istekYol, istekUyari, brand.name].join('\n\n'),
    html: letter({
      locale, title: istekBaslik, preview: istekYol, intro: istekGiris, strong: istekYol, small: istekUyari,
      plate: escapeHtml(name), plateStyle: `padding:14px 26px 16px;font:700 28px/1.25 ${serif};word-break:break-word`,
    }),
  }
}
