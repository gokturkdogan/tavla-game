import { defineCatalog } from '../catalog'

export const hata = defineCatalog(
  {
    epostaBos: 'E-posta adresini yaz.',
    epostaGecersiz: 'Bu adres eksik görünüyor. Örnek: ad@example.com',
    masaAcilmadi: 'Masa bu tarayıcıda açılamadı. Tarayıcını güncelle veya başka bir tarayıcı dene.',
  },
  {
    epostaBos: 'Введите адрес электронной почты.',
    epostaGecersiz: 'Похоже, адрес неполный. Пример: name@example.com',
    masaAcilmadi: 'Не удалось открыть доску в этом браузере. Обновите его или попробуйте другой.',
  },
)

export type ErrorKey = keyof typeof hata.tr
