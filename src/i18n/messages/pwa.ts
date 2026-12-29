import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

export const pwa = defineCatalog(
  {
    yukle: 'Uygulamayı yükle',
    anaEkran: 'Ana ekrana ekle',
    kurMetin: `${brand.name} tam ekran, uygulama gibi açılır. Eklemeden de oynayabilirsin.`,
    iosPaylas: 'Paylaş düğmesine dokun. Görünmüyorsa önce sayfa menüsünü aç.',
    iosEkle: '“Ana Ekrana Ekle” seçeneğine dokun.',
    iosOnay: 'Sağ üstteki “Ekle” düğmesine dokun.',
    iosGiris: 'Ana ekrandan ilk açılışta yeniden giriş yapman gerekebilir.',
    yeniSurum: 'Yeni sürüm hazır',
    yenile: 'Yenile',
    cevrimdisi: 'Bağlantı yok',
    cevrimdisiMetin: 'Bağlantı gelince oyun kendiliğinden açılır. Süren maçta süre işlemeye devam eder.',
    tekrarDene: 'Tekrar dene',
  },
  {
    yukle: 'Установить',
    anaEkran: 'На главный экран',
    kurMetin: `${brand.name} откроется на весь экран, как приложение. Играть можно и без этого.`,
    iosPaylas: 'Нажмите «Поделиться». Если кнопки не видно, сначала откройте меню страницы.',
    iosEkle: 'Выберите «На экран „Домой“».',
    iosOnay: 'Нажмите «Добавить» справа вверху.',
    iosGiris: 'При первом запуске с экрана «Домой» может понадобиться войти ещё раз.',
    yeniSurum: 'Есть обновление',
    yenile: 'Обновить',
    cevrimdisi: 'Нет соединения',
    cevrimdisiMetin: 'Игра откроется сама, когда появится связь. В начатой партии время продолжает идти.',
    tekrarDene: 'Повторить',
  },
)
