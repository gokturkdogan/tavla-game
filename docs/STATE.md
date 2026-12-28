# Çalışma durumu

- Tamamlanan fazlar · 01, 02
- Aktif faz · 03, birinci bölüm bitti (marka, ikonlar, 16 avatar)
- Yollar · src/brand.ts, src/avatars.ts, src/i18n/avatar-names.ts, src/ui/{emblem,avatar,home-screen}, scripts/marka, scripts/ekran.mjs, docs/VARLIKLAR.md
- Doğrulandı · Kontroller, derleme, iki tarayıcıda E2E. 16 px favicon, 40 px avatarlar ve ana ekran görsel kontrolden geçti
- İlk iş · 03 ikinci bölüm: src/i18n/messages.ts yerine ekran bazlı kataloglar (ortak, giris, lobi, mac, profil, hata), anahtar eşleşme testi, Intl denetimi
- Sonra · Giriş ve lobi önizlemesi src/app/onizleme altında page.dev.tsx ile. Dört boyut ve iki dilde `pnpm shots`, sonuç gorsel-kontrol ajanına
- Açık · CI ilk push'ta denenecek. Çentik testi WebKit'te atlanıyor, gerçek iPhone'da bakılacak
- Kullanıcı kontrolü bekliyor · Amblem ve avatarların beğenisi: `pnpm dev`, ardından /onizleme/marka
- Dış bağımlılık · 03–07 için Neon veya e-posta anahtarı gerekmez
- Sonraki komut · `/tavla-faz 03`
