# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11
- Yollar · src/server/lobby, src/app/api/lobby, src/app/{davet,mac}, src/ui/lobby, src/ui/match/online-match.tsx, src/lobby-policy.ts, src/room-code.ts, tests/db/lobi.db.ts, tests/e2e-db/{kuyruk,davet}.spec.ts, tests/e2e/mac.onizleme.spec.ts
- Doğrulandı · 253 birim, 127 veritabanı, 81 ekran testi (1 atlandı), üretim derlemesinde 19 tarayıcı testi. 20 eşzamanlı oyuncu 10 ayrı maç, aynı son koltuk, davetin yeniden kullanımı, iptal ile eşleşme yarışı, çift rövanş. Chromium ile WebKit birbirine karşı hızlı oyun, girişsiz davet ve rövanş oynadı. Üç bilinçli hatayı testler yakaladı
- Bekliyor · Gmail girişi gerçek hesapla kabul edildi, gerçek kod e-postasının ulaşması denenmedi. Neon'da giriş, maç ve `pnpm test:db:neon` denenmedi (ayrı test dalı ve `TEST_DATABASE_URL` gerekir). Faz 09, 10 ve 11 şema değiştirmedi
- Başarısız · `repo:check` ve `test:repo`, çünkü `.claude/settings.json` içinde `.env` okuma yasakları yok. CI bu yüzden geçmez
- Kullanıcı yapacak · `.env` okuma yasaklarını geri ekle. Yayında `GMAIL_USER` ve `GMAIL_APP_PASSWORD` değerlerini Vercel ortam ayarlarına da gir (docs/HESAP.md). `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında. İki oyuncu için iki ayrı tarayıcı profili aç
- Bağlanacak · Faz 12 iki saniyelik sorgunun (`usePoll`) yerine canlı bildirim koyar. Faz 13 süre göstergesi, teslim düğmesi ve maç geçmişini ekler, maç ekranında bunlar henüz yok
- Bekleyen kontroller · Gerçek iPhone'da paylaşım penceresi, ses, dokunma, kod önerisi ve kare hızı ölçülmedi. Sesler kulakla onaylanmadı (`/onizleme/ses`). CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 12`
