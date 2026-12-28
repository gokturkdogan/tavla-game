# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09, 10
- Yollar · src/server/match/{command,run,view,store,events,dice,api}.ts, src/app/api/matches, src/match-policy.ts, tests/server/komut.test.ts, tests/db/komut.db.ts, tests/e2e-db/mac.spec.ts
- Doğrulandı · 251 birim, 107 veritabanı, 50 ekran testi (1 atlandı), üretim derlemesinde 12 tarayıcı testi (Chromium ve WebKit). Çift zar, iki sekme, sıra dışı ve üçüncü hesap, yasak ve eksik tur, son milisaniye, kayıp yanıt, commit hatası, teslim ile süre yarışı, olaylardan aynen kurma. Dört bilinçli hatayı testler yakaladı
- Bekliyor · Gerçek e-posta ulaşımı denenmedi, testler Gmail'i taklit eder. Neon'da giriş, maç ve `pnpm test:db:neon` denenmedi (ayrı test dalı ve `TEST_DATABASE_URL` gerekir). Faz 09 ve 10 şema değiştirmedi
- Kullanıcı yapacak · `.env.local` içine `GMAIL_USER` ve `GMAIL_APP_PASSWORD` yaz (docs/HESAP.md). `.claude/settings.json` içinden silinen `.env` okuma yasaklarını geri ekle, yoksa `repo:check` ve CI geçmez. `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında
- Bağlanacak · Faz 11 maçı `startMatch` ile açar, eşleşmeden önce `settleOverdue` çağırır. Faz 12 ve 13 `MatchView` görüntüsünü `MatchTable` ekranına verir. Maçın henüz ekranı yok
- Bekleyen kontroller · Sesler kulakla onaylanmadı (`/onizleme/ses`). Gerçek iPhone'da ses, dokunma, kod önerisi ve kare hızı ölçülmedi. CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 11`
