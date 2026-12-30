import { defineCatalog } from '../catalog'

/** Oyun kapalıyken telefona düşen bildirimin izni. Bildirimin kendi yazısı `arkadas` kataloğundadır. */
export const cihaz = defineCatalog(
  {
    ac: 'Bildirimleri aç',
    anahtar: 'Oyun kapalıyken bildirim',
    anlatim: 'Arkadaşlık isteği gelince bu cihaza haber gelir.',
    acildi: 'Bildirimler açıldı. Oyun kapalıyken de haber alırsın.',
    kapandi: 'Bildirimler kapatıldı.',
    engelli: 'Bildirimler engellenmiş. Cihaz veya tarayıcı ayarlarından izin verebilirsin.',
    olmadi: 'Bildirim ayarı değiştirilemedi. Bağlantını kontrol edip yeniden dene.',
    iphone: 'iPhone’da oyun kapalıyken bildirim almak için oyunu ana ekrana ekle ve oradan aç.',
  },
  {
    ac: 'Включить уведомления',
    anahtar: 'Уведомления, когда игра закрыта',
    anlatim: 'Новая заявка в друзья придёт на это устройство.',
    acildi: 'Уведомления включены. Они придут, даже если игра закрыта.',
    kapandi: 'Уведомления выключены.',
    engelli: 'Уведомления запрещены. Разрешите их в настройках устройства или браузера.',
    olmadi: 'Не удалось изменить настройку уведомлений. Проверьте соединение и попробуйте ещё раз.',
    iphone: 'Чтобы получать уведомления на iPhone, когда игра закрыта, добавьте её на экран «Домой» и открывайте оттуда.',
  },
)
