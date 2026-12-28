import { defineCatalog } from '../catalog'

export const giris = defineCatalog(
  {
    baslik: 'Masaya otur',
    aciklama: 'E-postana tek kullanımlık bir kod göndereceğiz. Şifre gerekmez.',
    eposta: 'E-posta adresin',
    kodGonder: 'Kodu gönder',
  },
  {
    baslik: 'Садитесь за доску',
    aciklama: 'Мы отправим одноразовый код на вашу почту. Пароль не нужен.',
    eposta: 'Ваша электронная почта',
    kodGonder: 'Получить код',
  },
)
