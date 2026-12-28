# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08
- Yollar · src/server/{env.ts,db,match}, drizzle/*.sql, scripts/db, tests/db, tests/server, docs/VERITABANI.md
- Yerelde doğrulandı · PostgreSQL 18 (Docker, Neon ile aynı ana sürüm), 49 test. İki kez migration, koltuk, tek aktif maç, çift olay, yinelenen profil, geri alma, eşzamanlı yazma, olaylardan yeniden kurma, sınırlı rol, sır sızdırmayan betikler. İstemci `next build` çıktısında denendi
- Neon'da doğrulandı · PostgreSQL 18, TLS 1.3, SCRAM-SHA-256-PLUS. 2 migration uygulandı, ikinci çalıştırma değişiklik üretmedi, 14 tablo. `sedef_app` rolü açıldı ve yetkileri katalogdan denetlendi, parolası yok, giriş yapamaz
- Kullanıcı yapacak · SQL Editor'da `sedef_app` parolasını ver, sahip rolünün sohbete yazılan parolasını yenile, `.env.local` dosyasını elle oluştur (izin ayarı ajana kapalı), `pnpm db:preflight` çalıştır
- Neon'da denenmedi · `sedef_app` ile gerçek giriş ve `pnpm test:db:neon` (ayrı test dalı gerekir)
- Bağlanacak · Faz 10 `lockMatch` ve `recordEvents` ile yazar, `command_receipts` hazır. Better Auth adaptörü şema adlarını aynen bekler
- Bekleyen kontroller · Sesler kulakla onaylanmadı (`/onizleme/ses`). Gerçek iPhone'da ses, dokunma ve kare hızı ölçülmedi. CI ilk push'ta denenecek
- Sonraki komut · `pnpm db:preflight` geçince `/tavla-faz 09`
