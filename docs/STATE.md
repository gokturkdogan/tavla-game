# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15
- Yollar · src/{proxy,security}.ts, src/server/page.ts, src/scene/quality.ts, src/ui/{picture,problem-screen}.tsx, src/app/{error,global-error,not-found}.tsx, tests/olcum, playwright.olcum.config.ts, docs/QA.md
- Doğrulandı · 303 birim, 149 veritabanı, 160 ekran testi (4 atlandı), üretim derlemesinde 64 hesaplı tarayıcı testi (3 atlandı). CSP, sır taraması, axe, sekiz ekran boyutu, kaynak birikmesi, yedekten dönüş ve ölçümler docs/QA.md içinde
- Gerçek tarayıcı · Masaüstü Chrome 159 oyunu kurulabilir sayar ve teklif eder. Gerçek iOS Safari ve Android Chrome denenmedi, bu makinede telefon veya emülatör yok. Liste docs/PWA.md içinde
- Bekliyor · Gerçek Ably hesabı, gerçek kod e-postasının ulaşması, Neon'da giriş, maç ve aynı bölge gecikmesi, `pnpm test:db:neon` denenmedi (`TEST_DATABASE_URL` gerekir). Faz 09–15 şema değiştirmedi
- Başarısız · `repo:check` ve `test:repo`, çünkü `.claude/settings.json` içinde `.env` okuma yasakları yok. CI bu yüzden geçmez
- Kullanıcı yapacak · `.env` okuma yasaklarını geri ekle. `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir. İstersen Ably anahtarı aç (docs/CANLI.md)
- Yayın · Kullanıcı Vercel'i bağladı, ortam değişkenlerini girdi ve yayını yaptı. Adres verilmedi, canlı sürüm henüz denetlenmedi. Tavla adı, harfsiz logo ve tanıtım README'si faz 16'ya eklendi
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında. İki oyuncu için iki ayrı tarayıcı profili aç
- Bekleyen kontroller · Gerçek iPhone'da kurulum, arka plan, paylaşım, ses, dokunma ve kare hızı. Sesler kulakla onaylanmadı (`/onizleme/ses`). CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 16`
