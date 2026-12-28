import { defineCatalog } from '../catalog'

export const giris = defineCatalog(
  {
    baslik: 'Masaya otur',
    aciklama: 'E-postana tek kullanımlık bir kod göndereceğiz. Şifre gerekmez.',
    eposta: 'E-posta adresin',
    kodGonder: 'Kodu gönder',
    kodBaslik: 'Kodu yaz',
    kodAciklama: '{adres} adresine altı haneli bir kod gönderdik.',
    kod: 'Giriş kodu',
    kalan: 'Kod {sure} daha geçerli.',
    girisYap: 'Giriş yap',
    yeniKod: 'Yeni kod iste',
    yeniKodSure: 'Yeni kod · {sure}',
    yeniKodGitti: 'Yeni kod gönderildi.',
    adresDuzelt: 'Adresi düzelt',
  },
  {
    baslik: 'Садитесь за доску',
    aciklama: 'Мы отправим одноразовый код на вашу почту. Пароль не нужен.',
    eposta: 'Ваша электронная почта',
    kodGonder: 'Получить код',
    kodBaslik: 'Введите код',
    kodAciklama: 'Мы отправили шестизначный код на {adres}.',
    kod: 'Код для входа',
    kalan: 'Код действует ещё {sure}.',
    girisYap: 'Войти',
    yeniKod: 'Новый код',
    yeniKodSure: 'Новый код · {sure}',
    yeniKodGitti: 'Новый код отправлен.',
    adresDuzelt: 'Изменить адрес',
  },
)
