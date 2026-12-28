import { brand } from '@/brand'
import { defineCatalog } from '../catalog'

export const ortak = defineCatalog(
  {
    baslik: `${brand.name} · Tavla`,
    aciklama: 'Telefonda iki kişilik tavla.',
    slogan: 'İki kişilik tavla, telefonunda.',
    hazirlaniyor: 'Masa hazırlanıyor. İlk oyun yakında burada.',
    dil: 'Dil',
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
    slogan: 'Короткие нарды на двоих — прямо в телефоне.',
    hazirlaniyor: 'Готовим доску. Скоро здесь можно будет сыграть.',
    dil: 'Язык',
    masaGorseli: 'Доска для нардов с начальной расстановкой',
    sesAyarlari: 'Настройки звука',
    seslerAcik: 'Звук включён',
    genelSes: 'Громкость',
    efektSesi: 'Эффекты',
    ortamSesi: 'Фон',
    kapat: 'Закрыть',
  },
)
