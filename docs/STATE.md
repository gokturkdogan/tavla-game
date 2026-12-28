# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 12
- Yollar · src/live, src/server/live, src/app/api/live, src/play/playback.ts, src/ui/{use-feed.ts,match/online-match.tsx,match/use-command.ts,lobby/use-lobby.ts}, tests/live, tests/db/canli.db.ts, tests/e2e-db/{esitleme.spec,sahte-ably,ably-yakala}.ts, docs/CANLI.md
- Doğrulandı, temel mod · 285 birim, 144 veritabanı, 86 ekran testi (1 atlandı), üretim derlemesinde 31 tarayıcı testi. Gizlenen, ağı kesilen ve yenilenen ekran rakiple aynı son sürümde ve aynı tahtada bitti. Kayıp yanıtlı zar ikinci kez atılmadı. Altı bilinçli hatayı testler yakaladı
- Doğrulandı, sağlayıcılı mod · Gerçek Ably istemci paketi ve sunucu kodu, sahte Ably ile. Yinelenen, geciken, kaybolan bildirim, başarısız yayın, kopan kanal ve yanlış üyelik
- Bekliyor · Gerçek Ably hesabı denenmedi, `ABLY_API_KEY` boş ve oyun onsuz çalışır. Gerçek kod e-postasının ulaşması, Neon'da giriş, maç ve sorgu süresi, `pnpm test:db:neon` denenmedi (`TEST_DATABASE_URL` gerekir). Faz 09–12 şema değiştirmedi
- Başarısız · `repo:check` ve `test:repo`, çünkü `.claude/settings.json` içinde `.env` okuma yasakları yok. CI bu yüzden geçmez
- Kullanıcı yapacak · `.env` okuma yasaklarını geri ekle. `GMAIL_USER` ve `GMAIL_APP_PASSWORD` değerlerini Vercel'e gir. `neondb_owner` parolasını yenileyip `DATABASE_URL_DIRECT` değerini değiştir. İstersen Ably anahtarı aç (docs/CANLI.md)
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında. İki oyuncu için iki ayrı tarayıcı profili aç
- Bağlanacak · Faz 13 süre göstergesi, teslim düğmesi ve maç geçmişini ekler. Kalan süre `MatchView.remainingMs` ve sürüm sorgusunda hazır
- Bekleyen kontroller · Gerçek iPhone'da arka plan, paylaşım, ses, dokunma ve kare hızı ölçülmedi. Sesler kulakla onaylanmadı (`/onizleme/ses`). CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 13`
