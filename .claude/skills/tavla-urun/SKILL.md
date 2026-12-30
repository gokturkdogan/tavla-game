---
name: tavla-urun
description: Dükkâna çerçeve, isim efekti, avatar, pul, zar veya tahta takımı, masaya ikram, nargile, hazır söz veya ifade eklerken dokunulacak yerlerin tam listesi.
---
Kimlikler hesapta saklanır: var olanı silme, yeniden adlandırma. Önce aynı türden bir ürünü `grep -rn "<kimlik>" src scripts tests` ile izle, yenisi aynı yerlere girer.

| Tür | Görünüm | Resim |
| --- | --- | --- |
| Çerçeve `cerceve-*` | `scripts/marka/cerceveler.mjs`, `src/ui/avatar.module.css` | `pnpm marka` |
| İsim efekti `isim-*` | `src/ui/player-name.module.css`, `src/scene/gift-model.ts` | yok |
| Avatar | `src/avatars.ts`, `scripts/marka/ozel-avatarlar.mjs` (hareketli ve `-sabit`) | `pnpm marka` |
| Pul `pul-*` | `src/scene/checker-sets.ts`, izi `src/scene/checker-trails.ts` | `pnpm marka:takim` |
| Zar `zar-*` | `src/scene/dice-sets.ts`, izi `src/scene/trails.ts` | `pnpm marka:takim` |
| Tahta `tahta-*` | `src/scene/board-sets.ts` | `pnpm marka:takim` |
| İkram | `src/scene/treat-models.ts`, `src/scene/treat-kitchen.ts` | `pnpm marka:ikram` |
| Nargile `nargile-*` | `src/scene/hookah.ts` | `pnpm marka:ikram` |
| Söz ve ifade | `src/says.ts`, `scripts/marka/ifadeler.mjs` | `pnpm marka` |

1. Kimlik ve fiyat `src/shop.ts`. İkram ayrıca `treatGroups` içinde tek bölüme girer. En pahalı ikram en ucuz kalıcı üründen ucuz kalır.
2. TR ve RU ad `src/i18n/shop-names.ts`, avatarda `src/i18n/avatar-names.ts`.
3. Veritabanı kısıtları bu listelerden üretilir: `pnpm db:generate --name <konu>`, çıkan SQL'i oku. Canlıya uygulama ayrı iştir ve `tavla-canli` ister.
4. Üretilen dosyayı elle düzenleme. Sayı değiştiyse `docs/VARLIKLAR.md` ve sayıyı yazan testler (`scripts/marka.test.mjs`) da değişir.
5. Test: `pnpm -s test tests/play/dukkan.test.ts tests/scene`, `pnpm -s test:repo`, `pnpm -s test:db tests/db/odul.db.ts tests/db/sema.db.ts`.
6. Görünüm `tavla-ekran` ile: takımlar `/onizleme/takim`, ikramlar `/onizleme/ikram`, dükkân `/onizleme/profil`, masada `/onizleme/masa`. İki koltuktan, 390 px ve yatayda, hareket için `--anlar` ile.
