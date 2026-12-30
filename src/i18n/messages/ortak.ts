import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

export const ortak = defineCatalog(
  {
    baslik: brand.name,
    aciklama: 'Telefonda iki kişilik tavla.',
    ayarlar: 'Ayarlar',
    dil: 'Dil',
    ses: 'Ses',
    masaGorseli: 'Açılış dizilişinde tavla masası',
    sesAyarlari: 'Ses ayarları',
    seslerAcik: 'Sesler açık',
    genelSes: 'Genel düzey',
    efektSesi: 'Efektler',
    ortamSesi: 'Ortam sesi',
    kapat: 'Kapat',
  },
  {
    baslik: `${brand.name} · Короткие нарды`,
    aciklama: 'Короткие нарды на двоих в телефоне.',
    ayarlar: 'Настройки',
    dil: 'Язык',
    ses: 'Звук',
    masaGorseli: 'Доска для нардов с начальной расстановкой',
    sesAyarlari: 'Настройки звука',
    seslerAcik: 'Звук включён',
    genelSes: 'Громкость',
    efektSesi: 'Эффекты',
    ortamSesi: 'Фон',
    kapat: 'Закрыть',
  },
)
