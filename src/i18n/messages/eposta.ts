import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

/** Onay kodu e-postası. Bağlantı ve görsel taşımaz. */
export const eposta = defineCatalog(
  {
    konu: `{kod} · ${brand.name} onay kodun`,
    baslik: 'Onay kodun',
    sure: { one: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.', other: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.' },
    uyari: 'Bu kodu sen istemediysen e-postayı yok say. Kodu kimseyle paylaşma.',
  },
  {
    konu: `{kod} — код подтверждения ${brand.name}`,
    baslik: 'Ваш код подтверждения',
    sure: {
      one: 'Код действует {sayi} минуту и подходит только один раз.',
      few: 'Код действует {sayi} минуты и подходит только один раз.',
      many: 'Код действует {sayi} минут и подходит только один раз.',
      other: 'Код действует {sayi} минуты и подходит только один раз.',
    },
    uyari: 'Если вы не запрашивали код, просто удалите это письмо. Никому не сообщайте код.',
  },
)
