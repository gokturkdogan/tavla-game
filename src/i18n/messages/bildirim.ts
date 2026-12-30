import { defineCatalog } from '../catalog'

/** Üst çubuktaki zil ve sağdan açılan bildirim paneli. */
export const bildirim = defineCatalog(
  {
    baslik: 'Bildirimler',
    ac: { one: 'Bildirimler, {sayi} yeni', other: 'Bildirimler, {sayi} yeni' },
    yeni: 'Yeni',
    kabulEtti: '{ad} arkadaşlık isteğini kabul etti.',
    davet: 'Maç daveti',
    davetEtti: '{ad} seni maça davet ediyor.',
    davetKabul: '{ad} maç davetini kabul etti. Süre işliyor, masaya geç.',
    oyna: 'Kabul et',
    reddet: 'Reddet',
    reddedildi: 'Davet reddedildi.',
    bos: 'Bildirimin yok. Maç davetleri ve arkadaşlık istekleri burada görünür.',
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
    davet: 'Приглашение в игру',
    davetEtti: '{ad} зовёт вас сыграть партию.',
    davetKabul: 'Приглашение принято: {ad}. Время идёт, садитесь за доску.',
    oyna: 'Принять',
    reddet: 'Отклонить',
    reddedildi: 'Приглашение отклонено.',
    bos: 'Уведомлений нет. Здесь появятся приглашения и заявки в друзья.',
    arkadaslar: 'Открыть список друзей',
  },
)
