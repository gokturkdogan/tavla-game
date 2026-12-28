# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09
- Yollar · src/server/{http.ts,account,mail}, src/app/{gate.tsx,api,profil}, src/ui/{login,profile}-*, src/profile-name.ts, tests/{db/hesap.db.ts,e2e-db}, docs/HESAP.md
- Doğrulandı · 242 birim, 88 veritabanı, 50 ekran testi (1 atlandı, çentik taklidi WebKit'te yok), üretim derlemesinde 10 hesap testi (Chromium ve WebKit). Yeni ve dönen üye, süresi dolan ve tekrar kullanılan kod, paralel doğrulama, ad yarışı, uygunsuz avatar, çıkış, Rusça e-posta
- Bekliyor · Gerçek e-posta ulaşımı denenmedi, testler Gmail'i taklit eder. Gmail bilgileri girilince kendi adresinle bir kez dene
- Kullanıcı yapacak · `.env.local` içine `GMAIL_USER` ve `GMAIL_APP_PASSWORD` yaz (docs/HESAP.md), diğer giriş ayarları dolu. `.claude/settings.json` içinden silinen `.env` okuma yasaklarını geri ekle. Sohbete yazılan `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında
- Neon'da denenmedi · Giriş akışı ve `pnpm test:db:neon` (ayrı test dalı ve `TEST_DATABASE_URL` gerekir). Faz 09 şema değiştirmedi
- Bağlanacak · Faz 10 rotaları `serve`, `requireSameOrigin` ve `requirePlayer` kullanır, `lockMatch` ve `recordEvents` ile yazar
- Bekleyen kontroller · Sesler kulakla onaylanmadı (`/onizleme/ses`). Gerçek iPhone'da ses, dokunma, kod önerisi ve kare hızı ölçülmedi. CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 10`
