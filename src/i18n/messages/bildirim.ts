import { defineCatalog } from '../catalog'

/** Üst çubuktaki zil ve sağdan açılan bildirim paneli. */
export const bildirim = defineCatalog(
  {
    baslik: 'Bildirimler',
    ac: { one: 'Bildirimler, {sayi} yeni', other: 'Bildirimler, {sayi} yeni' },
    yeni: 'Yeni',
    kabulEtti: '{ad} arkadaşlık isteğini kabul etti.',
    bos: 'Bildirimin yok. Arkadaşlık istekleri ve yanıtları burada görünür.',
    arkadaslar: 'Arkadaşlarımı aç',
  },
  {
    baslik: 'Уведомления',
    ac: {
      one: 'Уведомления, {sayi} новое',
      few: 'Уведомления, {sayi} новых',
      many: 'Уведомления, {sayi} новых',
      other: 'Уведомления, {sayi} нового',
    },
    yeni: 'Новое',
    kabulEtti: 'Ваша заявка в друзья принята: {ad}.',
    bos: 'Уведомлений нет. Здесь появятся заявки в друзья и ответы на них.',
    arkadaslar: 'Открыть список друзей',
  },
)
