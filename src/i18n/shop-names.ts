import type { TreatId, WearableId } from '@/shop'
import type { Locale } from './locale'

/** Çerçeve, isim efekti, pul takımı, zar ve ikramların görünen adları. Avatarların adı `avatar-names.ts` içindedir. */
export const shopNames: Readonly<Record<Locale, Readonly<Record<WearableId | TreatId, string>>>> = {
  tr: {
    'cerceve-pirinc': 'Pirinç', 'cerceve-sedef': 'Kakma işi', 'cerceve-neon': 'Neon halka', 'cerceve-buz': 'Buz', 'cerceve-alev': 'Alev', 'cerceve-gokkusagi': 'Gökkuşağı',
    'cerceve-telkari': 'Telkari', 'cerceve-defne': 'Defne dalı', 'cerceve-cini': 'Çini', 'cerceve-dalga': 'Dalga', 'cerceve-gul': 'Gül bahçesi', 'cerceve-simsek': 'Şimşek', 'cerceve-galaksi': 'Galaksi', 'cerceve-elmas': 'Elmas',
    'isim-mavi': 'Mavi neon', 'isim-pembe': 'Pembe neon', 'isim-yesil': 'Yeşil neon', 'isim-altin': 'Altın yaldız', 'isim-alev': 'Alevli', 'isim-gokkusagi': 'Renk geçişi',
    'isim-mor': 'Mor neon', 'isim-turuncu': 'Turuncu neon', 'isim-krom': 'Krom', 'isim-buz': 'Buzlu', 'isim-deniz': 'Deniz dalgası', 'isim-yakut': 'Yakut parıltısı', 'isim-galaksi': 'Yıldız tozu',
    'pul-gul': 'Gül oyma', 'pul-yildiz': 'Selçuklu yıldızı', 'pul-lale': 'Lale çini', 'pul-nazar': 'Nazar', 'pul-mermer': 'Damarlı mermer', 'pul-telkari': 'Telkari işi', 'pul-neon': 'Neon devre', 'pul-ejder': 'Ejder pulu',
    'zar-gul': 'Gül yaprağı', 'zar-yildiz': 'Yıldızlı gece', 'zar-pirinc': 'Dövme pirinç', 'zar-buz': 'Buz kristali', 'zar-neon': 'Neon', 'zar-alev': 'Kor ateş', 'zar-simsek': 'Yıldırım', 'zar-galaksi': 'Samanyolu',
    'tahta-gul': 'Gül ağacı', 'tahta-gece': 'Gece mavisi', 'tahta-cini': 'İznik çinisi', 'tahta-sedef': 'Kakma ceviz', 'tahta-mermer': 'Beyaz mermer', 'tahta-neon': 'Neon şehir', 'tahta-ejder': 'Ejder yuvası', 'tahta-uzay': 'Derin uzay',
    cay: 'Çay', simit: 'Simit', kahve: 'Türk kahvesi', cerez: 'Çerez', lokum: 'Lokum', limonata: 'Limonata', karpuz: 'Karpuz', dondurma: 'Dondurma', baklava: 'Baklava', semaver: 'Semaver',
    ayran: 'Ayran', gazoz: 'Gazoz', kestane: 'Kestane', salep: 'Salep', midye: 'Midye dolma', meyve: 'Meyve tabağı', pasta: 'Yaş pasta', kunefe: 'Künefe',
    'nargile-elma': 'Çift elmalı nargile', 'nargile-nane': 'Naneli nargile', 'nargile-uzum': 'Üzümlü nargile', 'nargile-karpuz': 'Karpuzlu nargile', 'nargile-seftali': 'Şeftalili nargile', 'nargile-gul': 'Güllü nargile', 'nargile-kahve': 'Kahveli nargile',
  },
  ru: {
    'cerceve-pirinc': 'Латунь', 'cerceve-sedef': 'Инкрустация', 'cerceve-neon': 'Неоновое кольцо', 'cerceve-buz': 'Лёд', 'cerceve-alev': 'Пламя', 'cerceve-gokkusagi': 'Радуга',
    'cerceve-telkari': 'Филигрань', 'cerceve-defne': 'Лавровая ветвь', 'cerceve-cini': 'Изразец', 'cerceve-dalga': 'Волна', 'cerceve-gul': 'Розовый сад', 'cerceve-simsek': 'Молния', 'cerceve-galaksi': 'Галактика', 'cerceve-elmas': 'Бриллиант',
    'isim-mavi': 'Синий неон', 'isim-pembe': 'Розовый неон', 'isim-yesil': 'Зелёный неон', 'isim-altin': 'Позолота', 'isim-alev': 'Огненное', 'isim-gokkusagi': 'Перелив',
    'isim-mor': 'Фиолетовый неон', 'isim-turuncu': 'Оранжевый неон', 'isim-krom': 'Хром', 'isim-buz': 'Ледяное', 'isim-deniz': 'Морская волна', 'isim-yakut': 'Блеск рубина', 'isim-galaksi': 'Звёздная пыль',
    'pul-gul': 'Резная роза', 'pul-yildiz': 'Сельджукская звезда', 'pul-lale': 'Тюльпан', 'pul-nazar': 'От сглаза', 'pul-mermer': 'Мрамор', 'pul-telkari': 'Филигранные', 'pul-neon': 'Неоновые', 'pul-ejder': 'Драконья чешуя',
    'zar-gul': 'Лепестки роз', 'zar-yildiz': 'Звёздная ночь', 'zar-pirinc': 'Кованая латунь', 'zar-buz': 'Ледяной кристалл', 'zar-neon': 'Неон', 'zar-alev': 'Жаркие угли', 'zar-simsek': 'Гроза', 'zar-galaksi': 'Млечный Путь',
    'tahta-gul': 'Розовое дерево', 'tahta-gece': 'Синева ночи', 'tahta-cini': 'Изникский фаянс', 'tahta-sedef': 'Орех с узором', 'tahta-mermer': 'Белый мрамор', 'tahta-neon': 'Неоновый город', 'tahta-ejder': 'Логово дракона', 'tahta-uzay': 'Глубокий космос',
    cay: 'Чай', simit: 'Симит', kahve: 'Кофе по-турецки', cerez: 'Орешки', lokum: 'Лукум', limonata: 'Лимонад', karpuz: 'Арбуз', dondurma: 'Мороженое', baklava: 'Пахлава', semaver: 'Самовар',
    ayran: 'Айран', gazoz: 'Газировка', kestane: 'Каштаны', salep: 'Салеп', midye: 'Мидии', meyve: 'Фрукты', pasta: 'Торт', kunefe: 'Кюнефе',
    'nargile-elma': 'Кальян «Яблоко»', 'nargile-nane': 'Кальян «Мята»', 'nargile-uzum': 'Кальян «Виноград»', 'nargile-karpuz': 'Кальян «Арбуз»', 'nargile-seftali': 'Кальян «Персик»', 'nargile-gul': 'Кальян «Роза»', 'nargile-kahve': 'Кальян «Кофе»',
  },
}
