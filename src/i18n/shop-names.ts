import type { EffectId, FrameId, TreatId } from '@/shop'
import type { Locale } from './locale'

/** Çerçeve, isim efekti ve ikramların görünen adları. Avatarların adı `avatar-names.ts` içindedir. */
export const shopNames: Readonly<Record<Locale, Readonly<Record<FrameId | EffectId | TreatId, string>>>> = {
  tr: {
    'cerceve-pirinc': 'Pirinç', 'cerceve-sedef': 'Kakma işi', 'cerceve-neon': 'Neon halka', 'cerceve-buz': 'Buz', 'cerceve-alev': 'Alev', 'cerceve-gokkusagi': 'Gökkuşağı',
    'isim-mavi': 'Mavi neon', 'isim-pembe': 'Pembe neon', 'isim-yesil': 'Yeşil neon', 'isim-altin': 'Altın yaldız', 'isim-alev': 'Alevli', 'isim-gokkusagi': 'Renk geçişi',
    cay: 'Çay', simit: 'Simit', kahve: 'Türk kahvesi', cerez: 'Çerez', lokum: 'Lokum', limonata: 'Limonata', karpuz: 'Karpuz', dondurma: 'Dondurma', baklava: 'Baklava', semaver: 'Semaver',
  },
  ru: {
    'cerceve-pirinc': 'Латунь', 'cerceve-sedef': 'Инкрустация', 'cerceve-neon': 'Неоновое кольцо', 'cerceve-buz': 'Лёд', 'cerceve-alev': 'Пламя', 'cerceve-gokkusagi': 'Радуга',
    'isim-mavi': 'Синий неон', 'isim-pembe': 'Розовый неон', 'isim-yesil': 'Зелёный неон', 'isim-altin': 'Позолота', 'isim-alev': 'Огненное', 'isim-gokkusagi': 'Перелив',
    cay: 'Чай', simit: 'Симит', kahve: 'Кофе по-турецки', cerez: 'Орешки', lokum: 'Лукум', limonata: 'Лимонад', karpuz: 'Арбуз', dondurma: 'Мороженое', baklava: 'Пахлава', semaver: 'Самовар',
  },
}
