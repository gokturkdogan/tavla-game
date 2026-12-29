import { defineCatalog } from '../catalog'

export const sayfa = defineCatalog(
  {
    yok: 'Bu sayfa yok',
    yokMetin: 'Adres eksik veya değişmiş olabilir.',
    basaDon: 'Ana ekrana dön',
    acilmadi: 'Sayfa açılmadı',
    acilmadiMetin: 'Sorun bizde. Süren maçın kayıtlı, sayfa açılınca kaldığın yerden sürer.',
    tekrarDene: 'Tekrar dene',
  },
  {
    yok: 'Такой страницы нет',
    yokMetin: 'Возможно, адрес неполный или изменился.',
    basaDon: 'На главную',
    acilmadi: 'Страница не открылась',
    acilmadiMetin: 'Проблема на нашей стороне. Начатая партия сохранена и продолжится с того же места.',
    tekrarDene: 'Повторить',
  },
)
