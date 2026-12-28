# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03
- Yollar · src/i18n/{catalog,locale}.ts, src/i18n/messages/, src/ui/{locale-provider,language-switch,screen,button,login-screen,lobby-screen,home-screen}.tsx, src/app/onizleme/{giris,lobi}, scripts/marka/masa.mjs, tests/e2e/onizleme.spec.ts
- Doğrulandı · Kontroller, derleme ve E2E (Chromium, WebKit, önizleme). Anahtar, alan ve çoğul eşleşmesi testte. Giriş ve lobi 320×568, 360×800, 390×844, 844×390 ve masaüstünde iki dilde incelendi
- Bilgi · E2E önizleme sayfaları için 3000'deki `pnpm dev` sunucusunu kullanır, yoksa kendisi açar. Başka port için ONIZLEME_PORT
- Bağlanacak · Kod gönderimi ve profil faz 09, eşleşme ve davet faz 11, masa görselinin gerçek sahnesi faz 05
- Açık · CI ilk push'ta denenecek. Çentik testi WebKit'te atlanıyor, gerçek iPhone'da bakılacak
- Kullanıcı kontrolü bekliyor · Marka, avatar ve ekranların beğenisi: `pnpm dev`, ardından /onizleme/marka, /onizleme/giris, /onizleme/lobi
- Dış bağımlılık · 04–07 için Neon veya e-posta anahtarı gerekmez
- Sonraki komut · `/tavla-faz 04`
