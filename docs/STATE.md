# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14
- Yollar · src/app/{manifest.ts,sw.js,cevrimdisi}, src/pwa/{policy.ts,worker.js}, src/ui/pwa/*, src/ui/{flat-board,table-canvas,tab-store,session-notes}, src/play/path.ts, tests/{vekil,onbellek}.ts, tests/e2e/{pwa,pwa.onizleme,sade.onizleme}.spec.ts, tests/e2e-db/pwa.spec.ts
- Doğrulandı · 294 birim, 147 veritabanı, 135 ekran testi (2 atlandı), üretim derlemesinde 57 hesaplı tarayıcı testi. Manifest, simgeler, önbellek içeriği, çevrimdışı ekran, sürüm yenileme, çıkış temizliği, kesinti ve sade tahtayla sunucu akışı Chromium ve WebKit emülasyonunda geçti
- Gerçek tarayıcı · Masaüstü Chrome 159 oyunu kurulabilir sayar ve teklif eder. Gerçek iOS Safari ve Android Chrome denenmedi, bu makinede telefon veya emülatör yok. Liste docs/PWA.md içinde
- Bekliyor · Gerçek Ably hesabı, gerçek kod e-postasının ulaşması, Neon'da giriş, maç ve sorgu süresi, `pnpm test:db:neon` denenmedi (`TEST_DATABASE_URL` gerekir). Faz 09–14 şema değiştirmedi
- Başarısız · `repo:check` ve `test:repo`, çünkü `.claude/settings.json` içinde `.env` okuma yasakları yok. CI bu yüzden geçmez
- Kullanıcı yapacak · `.env` okuma yasaklarını geri ekle. `GMAIL_USER` ve `GMAIL_APP_PASSWORD` değerlerini Vercel'e gir. `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir. İstersen Ably anahtarı aç (docs/CANLI.md)
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında. İki oyuncu için iki ayrı tarayıcı profili aç
- Bekleyen kontroller · Gerçek iPhone'da kurulum, arka plan, paylaşım, ses, dokunma ve kare hızı. Sesler kulakla onaylanmadı (`/onizleme/ses`). CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 15`
