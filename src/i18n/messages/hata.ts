import { defineCatalog } from '../catalog'

export const hata = defineCatalog(
  {
    epostaBos: 'E-posta adresini yaz.',
    epostaGecersiz: 'Bu adres eksik görünüyor. Örnek: ad@example.com',
  },
  {
    epostaBos: 'Введите адрес электронной почты.',
    epostaGecersiz: 'Похоже, адрес неполный. Пример: name@example.com',
  },
)

export type ErrorKey = keyof typeof hata.tr
