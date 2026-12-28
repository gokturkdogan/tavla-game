import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

/** Giriş kodu e-postası. Bağlantı ve görsel taşımaz. */
export const eposta = defineCatalog(
  {
    konu: `{kod} · ${brand.name} giriş kodun`,
    baslik: 'Giriş kodun',
    sure: { one: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.', other: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.' },
    uyari: 'Bu kodu sen istemediysen e-postayı yok say. Kodu kimseyle paylaşma.',
  },
  {
    konu: `{kod} — код для входа в ${brand.name}`,
    baslik: 'Ваш код для входа',
    sure: {
      one: 'Код действует {sayi} минуту и подходит только один раз.',
      few: 'Код действует {sayi} минуты и подходит только один раз.',
      many: 'Код действует {sayi} минут и подходит только один раз.',
      other: 'Код действует {sayi} минуты и подходит только один раз.',
    },
    uyari: 'Если вы не запрашивали код, просто удалите это письмо. Никому не сообщайте код.',
  },
)
