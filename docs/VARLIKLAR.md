# Varlık kaynakları ve lisansları

| Varlık | Kaynak | Lisans |
| --- | --- | --- |
| Amblem, uygulama simgeleri, favicon | Bu proje için çizildi · `scripts/marka/amblem.mjs` | Projeye ait |
| README afişi · `docs/media/banner.svg` | Bu proje için çizildi, yazılar harf çizgisidir · `scripts/marka/afis.mjs` | Projeye ait, harfler SIL OFL 1.1 |
| README kayıtları · `docs/media/*.webp` | Üretim derlemesinden, örnek hesaplarla çekilir · `pnpm tanitim` | Projeye ait |
| 16 avatar · `public/avatars/` | Bu proje için çizildi · `scripts/marka/avatarlar.mjs` | Projeye ait |
| 12 hareketli avatar · `public/avatars/` | Bu proje için çizildi · `scripts/marka/ozel-avatarlar.mjs` | Projeye ait |
| 8 şekilli avatar çerçevesi · `public/frames/` | Bu proje için çizildi · `scripts/marka/cerceveler.mjs` | Projeye ait |
| 25 ikram ve kazanç modelleri | Kodla modellenir, dosyası yoktur · `src/scene/{treat-models,treat-kitchen,hookah,reward-models}.ts` | Projeye ait |
| 8 pul ve 8 zar takımı | Çalışırken çizilir, dosyası yoktur · `src/scene/{checker-sets,dice-sets}.ts` | Projeye ait |
| Takım görselleri · `public/sets/` | Aynı takımlardan çekilir · `pnpm marka:takim` | Projeye ait |
| İkram görselleri · `public/treats/` | Aynı modellerden çekilir · `pnpm marka:ikram` | Projeye ait |
| E-posta logosu · `src/server/mail/logo.gif` | `src/scene/logo-scene.ts` sahnesinden çekilir · `pnpm marka:logo` | Projeye ait, harfler SIL OFL 1.1 |
| Masa görseli · `public/brand/masa.webp` | Projenin 3D sahnesinden çekilir · `pnpm marka:masa` | Projeye ait |
| Ahşap, keçe ve sedef dokuları | Çalışırken üretilir, dosyası yoktur · `src/scene/textures.ts` | Projeye ait |
| Tüm sesler | Çalışırken üretilir, dosyası ve örneği yoktur · `src/audio/synth.ts` | Projeye ait |
| three | [npm · three](https://www.npmjs.com/package/three) | MIT |
| Marka yazısı · `public/brand/marka-yazisi-*.svg` | Cormorant 600 harf çizgilerinden üretilir | SIL OFL 1.1 |
| Cormorant 600 · başlık | [google/fonts · cormorant](https://github.com/google/fonts/tree/main/ofl/cormorant) | SIL OFL 1.1 · `src/app/fonts/cormorant-OFL.txt` |
| Onest 400–700 · gövde | [google/fonts · onest](https://github.com/google/fonts/tree/main/ofl/onest) | SIL OFL 1.1 · `src/app/fonts/onest-OFL.txt` |

- `src/` ve `public/` altındaki üretilen dosyaları elle düzenleme. Çizimi veya `src/brand.ts` dosyasını değiştir, `pnpm marka` çalıştır.
- Yazı tipleri fontTools 4.60 ile sabitlendi ve Latin, Türkçe, Rusça ile gereken işaretlere indirildi (`varLib.instancer`, ardından `pyftsubset --flavor=woff2`). Yeni bir işaret gerekirse `pnpm test:repo` eksik harfi bildirir.
- Avatar kimlikleri profilde saklanır. Çizim değişebilir, kimlik değişmez.
