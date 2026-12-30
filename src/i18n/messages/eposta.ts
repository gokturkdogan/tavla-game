import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

/** E-posta metinleri. Hiçbiri bağlantı taşımaz, tek görsel gömülü logodur. */
export const eposta = defineCatalog(
  {
    konu: `{kod} · ${brand.name} onay kodun`,
    baslik: 'Onay kodun',
    yonerge: 'Bu kodu Tavla ekranındaki kutuya yaz, sonra masaya otur.',
    sure: { one: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.', other: 'Kod {sayi} dakika geçerli ve bir kez kullanılır.' },
    uyari: 'Bu kodu sen istemediysen e-postayı yok say. Kodu kimseyle paylaşma.',
    istekKonu: '{ad} sana arkadaşlık isteği gönderdi',
    istekBaslik: 'Yeni arkadaşlık isteği',
    istekGiris: 'Bu oyuncu seninle arkadaş olmak istiyor:',
    istekYol: 'Yanıtlamak için Tavla’yı aç, profilindeki Arkadaşlarım sekmesine gir.',
    istekUyari: 'Tanımıyorsan isteği silebilirsin. E-posta adresin kimseye gösterilmez.',
  },
  {
    konu: `{kod} — код подтверждения ${brand.name}`,
    baslik: 'Ваш код подтверждения',
    yonerge: 'Введите этот код на экране игры и садитесь за доску.',
    sure: {
      one: 'Код действует {sayi} минуту и подходит только один раз.',
      few: 'Код действует {sayi} минуты и подходит только один раз.',
      many: 'Код действует {sayi} минут и подходит только один раз.',
      other: 'Код действует {sayi} минуты и подходит только один раз.',
    },
    uyari: 'Если вы не запрашивали код, просто удалите это письмо. Никому не сообщайте код.',
    istekKonu: 'Заявка в друзья от {ad}',
    istekBaslik: 'Новая заявка в друзья',
    istekGiris: 'Этот игрок хочет добавить вас в друзья:',
    istekYol: 'Чтобы ответить, откройте игру и зайдите в раздел «Друзья» в профиле.',
    istekUyari: 'Если вы не знакомы, заявку можно удалить. Ваш адрес почты никому не виден.',
  },
)
