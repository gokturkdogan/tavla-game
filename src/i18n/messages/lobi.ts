import { defineCatalog } from '../catalog'

export const lobi = defineCatalog(
  {
    baslik: 'Masa hazır',
    kural: { one: 'Tek el, hamle başına {sayi} saniye.', other: 'Tek el, hamle başına {sayi} saniye.' },
    hemenOyna: 'Hemen oyna',
    arkadasinlaOyna: 'Arkadaşınla oyna',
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
  },
)
