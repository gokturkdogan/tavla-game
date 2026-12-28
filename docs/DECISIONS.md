# Ürün kararları

Bu kayıt değişen kararların tek özeti. Yeni bir karar öncekinin yerini alsın. Ayrıntılar ilgili fazda kalsın.

## Sabit istekler

- Mobil web ve kurulabilir PWA. Türkçe ve doğal Rusça. Three.js ile gerçek 3D çapraz masa, taş ve zarlar, özenli sesler, logo ve favicon.
- Gerçek iki oyunculu çevrimiçi tavla. Sadece e-posta ile üyelik. Görünen isim ve hazır avatar. Fotoğraf yükleme veya URL'den çekme yok.
- Hedef Vercel ve mevcut Neon PostgreSQL. Kullanıcı veritabanının boş olduğunu bildirdi. Canlı durum henüz doğrulanmadı.

## Başlangıç varsayımları

- Sedef geçici marka. İlk sürüm kısa tavla, tek el, küpsüz. Normal, mars, katmerli mars. Bahis, jeton, ödeme, sohbet, bot ve genel sıralama ilk kapsamın dışında.
- Hızlı eşleşme, özel kod/bağlantı ve iki taraflı rövanş. Tur başına 90 saniye. Süre ve marka tek ayardan değişir.
- Şifresiz e-posta kodu, Better Auth, Resend veya uyumlu sağlayıcı. Takma ad ve 16 yerel avatar.
- Next.js App Router, pnpm, TypeScript, Drizzle ve Neon. Gerçek zamanlı bildirim için isteğe bağlı Ably. Anahtarsız ortamda sürüm sorgulama ile maç çalışır.
- Dikey ve yatay telefonda oynanır. Çevrimdışı ekran desteklenir. Canlı maç bağlantı ister.

## Teknik temel

- Node 26 LTS ve pnpm 10. Node sürümü `pnpm-workspace.yaml`, pnpm sürümü `package.json` içinde sabit. Vercel ikisini de destekler.
- TypeScript 6.0 ve ESLint 9. Next lint eklentileri TypeScript 7 ve ESLint 10'u henüz tam desteklemiyor. Destek gelince yükselt.
- Dil URL'de değil, `sedef-dil` çerezinde. Seçim yoksa tarayıcı dili, o da yoksa TR. Dil değişince sayfa yenilenmez. Çerez yalnız açık seçimde yazılır, girişten sonra da profil dilinden önce gelir.
- Metinler `src/i18n/messages/` altında ekran bazlı kataloglarda. Ayrı i18n paketi yok, çoğul, sayı ve tarih `Intl` ile. Ekran yalnız kendi kataloğunu `useText` ile alır, hata metin değil anahtar olarak tutulur.
- Maç dışı ekranlar `src/ui/screen.tsx` iskeletini kullanır. Çalışmayan eylem yayına çıkmaz, önizlemede kalır. Masa görseli dikey ve yatay iki kadrajdır, faz 05 aynı dosyaları gerçek sahneden üretir.
- Marka adı ve ana renkler `src/brand.ts`, avatar kimlikleri `src/avatars.ts`. Simge ve avatarlar elle değil `pnpm marka` ile değişir.
- Başlık Cormorant 600, gövde Onest. `page.dev.tsx` önizlemeleri yalnız `next dev`'de açılır.
- Sunucu modülleri `server-only` ve lint sınırıyla istemciden ayrı. `src/game` React, Next ve Three içe aktaramaz.

## Sır yönetimi

Paylaşılan eski bağlantıyı kullanma. Neon rolünün parolası yenilendikten sonra bağlantıları yalnız gizli ortam değişkenlerinden al. Başlangıç şablonunda gerçek sunucu, kullanıcı ve parola bulunmaz.
