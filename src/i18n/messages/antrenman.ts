import { defineCatalog } from '../catalog'

export const antrenman = defineCatalog(
  {
    baslik: 'Antrenman modu',
    metin: 'Bilgisayara karşı oyna. Süre yok, puan ve altın kazanılmaz.',
    zorluk: 'Zorluk seç',
    kolay: 'Kolay',
    orta: 'Orta',
    zor: 'Zor',
    bilgisayar: 'Bilgisayar · {zorluk}',
    zorlukDegistir: 'Zorluk değiştir',
    yarimKalir: 'Antrenman yarıda kalır, kaydedilmez.',
  },
  {
    baslik: 'Тренировка',
    metin: 'Играйте против компьютера. Без таймера, очки и монеты не начисляются.',
    zorluk: 'Выберите сложность',
    kolay: 'Лёгкая',
    orta: 'Средняя',
    zor: 'Сложная',
    bilgisayar: 'Бот · {zorluk}',
    zorlukDegistir: 'Сменить сложность',
    yarimKalir: 'Тренировка прервётся и не сохранится.',
  },
)
