# Konu ve dosya yolları

`node scripts/konu.mjs <konu>` bu bölümü ve aynı adlı kararları birlikte getirir. Yalnız ana yollar yazılır, ayrıntıyı `node scripts/harita.mjs <yol>` verir. Yeni konu eklenince buraya kısa bir bölüm aç, `repo:check` olmayan yolu bildirir.

## Kurallar ve oyun akışı
- Motor `src/game`, testleri `tests/game`. Hamle ve ödül hesabı `src/play`.
- Süre ve sınır ayarları `src/match-policy.ts`, `src/lobby-policy.ts`, `src/login-policy.ts`

## Maç sunucusu ve maç ekranı
- Karar: Maç sunucusu | Maç ekranı
- Sunucu `src/server/match`, uçlar `src/app/api/matches`. `readStanding` ve `baseOf` buradadır.
- Ekran `src/ui/match`. Oyuncu profili kutusu (her ekranda aynısı) `src/ui/match/player-sheet.tsx`, `src/ui/match/player-source.ts`, uç `src/app/api/oyuncular`. Satırdan açan düğme `src/ui/row-opener.tsx`
- Önizleme `/onizleme/mac?durum=pas&koltuk=A`, `/onizleme/oyun?zar=52`, `/onizleme/masa`

## Lobi ve eşleşme
- `src/server/lobby`, `src/ui/lobby`. Önizleme `/onizleme/lobi`
- Oyuncuya maç daveti `src/server/lobby/rooms.ts`, `src/app/api/lobby/invite`, gelen davet kutusu `src/ui/alerts/invite-banner.tsx`. Önizleme `/onizleme/lobi?cagri=1`, `?ekran=cagrildi`, `?ekran=arkadas`

## Antrenman
- Bilgisayar `src/play/bot.ts`, testi `tests/play/bilgisayar.test.ts`. Yasal turlar `distinctTurns` ile `src/game/moves.ts` içinden gelir.
- Ekran `src/ui/practice`, sayfa `src/app/antrenman`, metin `src/i18n/messages/antrenman.ts`. Yerel el `src/ui/practice/use-local-match.ts`, `/onizleme/oyun` da bunu kullanır
- Önizleme `/onizleme/antrenman?sahne=son&zar=61,52`, zarlara bilgisayarınkiler de dahildir

## Canlı eşitleme
- `src/live`, `src/server/live`, belge `docs/CANLI.md`

## 3D sahne ve ses
- Masa `src/scene/table-scene.ts`, `src/scene/table.ts`, `src/scene/camera.ts`, tuval `src/ui/table-canvas.tsx`. Ses `src/audio`
- Hareket kareleri `pnpm shots:hareket`. Sesler `/onizleme/ses`

## Dükkân, takımlar ve tahtalar
- Karar: Puan, altın ve ikramlar
- Katalog `src/shop.ts`, `src/avatars.ts`. Adlar `src/i18n/shop-names.ts`, `src/i18n/avatar-names.ts`, metin `src/i18n/messages/odul.ts`
- Sunucu `src/server/shop`, uç `src/app/api/dukkan`. Ekran `src/ui/profile/shop.tsx`, `src/ui/profile/set-stage.tsx`
- Pul `src/scene/checker-sets.ts`, `src/scene/checker-look.ts`. Zar `src/scene/dice-sets.ts`, `src/scene/die-look.ts`. Tahta `src/scene/board-sets.ts`, `src/scene/board-look.ts`
- İz `src/scene/trail-kit.ts`, `src/scene/trails.ts`, `src/scene/checker-trails.ts`. Vitrin `src/scene/shop-stage.ts`, `src/scene/dice-show.ts`, `src/scene/checker-show.ts`, `src/scene/board-show.ts`
- Resim `scripts/marka/takimlar.mjs`, `scripts/marka/cerceveler.mjs`, `scripts/marka/ozel-avatarlar.mjs`. Önizleme `/onizleme/takim`, `/onizleme/profil`

## İkramlar ve nargile
- Karar: Puan, altın ve ikramlar
- Sahne `src/scene/treats.ts`, `src/scene/treat-models.ts`, `src/scene/treat-kitchen.ts`, `src/scene/hookah.ts`. Sunucu `src/server/shop/treats.ts`
- Menü `src/ui/match/treat-menu.tsx`, resim `scripts/marka/ikramlar.mjs`. Önizleme `/onizleme/ikram`

## Puan, altın ve maç ödülü
- Karar: Puan, altın ve ikramlar
- Hesap `src/play/rewards.ts`. Sahne `src/scene/rewards.ts`, `src/scene/reward-models.ts`. Altın verme `scripts/db/altin.ts`

## Günlük sandık
- `src/daily.ts`, `src/server/daily`, `src/app/api/gunluk`, `src/ui/daily`, metin `src/i18n/messages/gunluk.ts`
- Sahne `src/scene/chest-show.ts`, `src/scene/chest-model.ts`, `src/scene/gift-model.ts`. Önizleme `/onizleme/lobi?gun=3&urun=cerceve-gul`

## Hazır sözler ve ifadeler
- Karar: Hazır sözler
- `src/says.ts`, `src/play/hearing.ts`, `src/server/match/says.ts`, resim `scripts/marka/ifadeler.mjs`
- `src/ui/match/talk-menu.tsx`, `src/ui/match/say-bubble.tsx`, `src/ui/match/emoji.tsx`

## Arkadaşlık
- `src/friends.ts`, `src/server/friends`, `src/app/api/arkadaslar`, `src/ui/profile/friends.tsx`, `src/ui/profile/use-friends.ts`

## Bildirim zili ve telefon bildirimi
- Karar: PWA ve telefon
- Zil `src/ui/alerts`, `src/app/api/bildirimler`, metin `src/i18n/messages/bildirim.ts`, kayan panel `src/ui/sheet.tsx`
- Telefon `src/push.ts`, `src/server/push`, `src/app/api/cihaz`, `src/ui/pwa`, `src/pwa/worker.js`, belge `docs/PWA.md`

## Ayar paneli ve profil
- `src/ui/settings`, `src/ui/sound-settings.tsx`, `src/ui/profile-form.tsx`, `src/ui/use-profile-actions.ts`
- Profil `src/ui/profile`, `src/app/profil`. Üstte sabit kart `src/ui/profile/wallet-card.tsx`. Hareket engeli `src/ui/gesture-guard.ts`

## Üyelik ve e-posta
- Karar: Üyelik
- `src/server/account`, `src/app/api/kayit`, `src/ui/login-screen.tsx`, belge `docs/HESAP.md`
- E-posta `src/server/mail`, `src/scene/logo-scene.ts`, `scripts/marka/logo.mjs`. Önizleme `/onizleme/posta`

## Veritabanı ve yayın
- Karar: Veritabanı | Yayın
- Şema `src/server/db/schema/game.ts`, SQL `drizzle`, araçlar `scripts/db`, testler `tests/db`. Belgeler `docs/VERITABANI.md`, `docs/DEPLOY.md`

## README ve marka görselleri
- `README.md`, `docs/media`, `tests/tanitim`, `scripts/marka/vitrin.mjs`, `scripts/marka/film.mjs`, `scripts/marka/readme.mjs`, `scripts/marka/simgeler.mjs`
