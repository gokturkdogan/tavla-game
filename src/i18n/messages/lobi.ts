import { defineCatalog } from '../catalog'

export const lobi = defineCatalog(
  {
    baslik: 'Masa hazır',
    kural: { one: 'Tek el, hamle başına {sayi} saniye.', other: 'Tek el, hamle başına {sayi} saniye.' },
    hemenOyna: 'Hemen oyna',
    arkadasinlaOyna: 'Arkadaşınla oyna',
    macBaslik: 'Maçın sürüyor',
    macMetin: 'Süre işliyor, masaya dön.',
    macaDon: 'Maça dön',
    araniyor: 'Rakip aranıyor',
    aramaMetin: 'Bu ekran açık kalsın. Rakip gelince oyun hemen başlar.',
    gecenSure: 'Geçen süre {sure}',
    vazgec: 'Vazgeç',
    bulundu: 'Rakip bulundu',
    aciliyor: 'Masa açılıyor…',
  },
  {
    baslik: 'Доска готова',
    kural: {
      one: 'Одна партия, {sayi} секунда на ход.',
      few: 'Одна партия, {sayi} секунды на ход.',
      many: 'Одна партия, {sayi} секунд на ход.',
      other: 'Одна партия, {sayi} секунды на ход.',
    },
    hemenOyna: 'Быстрая игра',
    arkadasinlaOyna: 'Играть с другом',
    macBaslik: 'Партия идёт',
    macMetin: 'Время идёт, вернитесь за доску.',
    macaDon: 'Вернуться в игру',
    araniyor: 'Ищем соперника',
    aramaMetin: 'Не закрывайте этот экран. Игра начнётся, как только придёт соперник.',
    gecenSure: 'Прошло {sure}',
    vazgec: 'Отмена',
    bulundu: 'Соперник найден',
    aciliyor: 'Открываем доску…',
  },
)
