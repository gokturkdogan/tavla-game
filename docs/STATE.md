# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07, 08
- Yollar · src/server/{env.ts,db,match}, drizzle/*.sql, scripts/db, tests/db, tests/server, docs/VERITABANI.md
- Yerelde doğrulandı · PostgreSQL 18 (Docker, Neon ile aynı ana sürüm), 49 test. İki kez migration, koltuk, tek aktif maç, çift olay, yinelenen profil, geri alma, eşzamanlı yazma, olaylardan yeniden kurma, sınırlı rol, sır sızdırmayan betikler. İstemci `next build` çıktısında denendi
- Neon'da doğrulandı · PostgreSQL 18, TLS 1.3, SCRAM-SHA-256-PLUS. 2 migration, 14 tablo, ikinci çalıştırma değişiklik üretmedi. `sedef_app` havuzdan giriş yaptı, veri okudu ve kilitledi, tablo açma ile olay silme reddedildi
- Kullanıcı yapacak · Sohbete yazılan `neondb_owner` parolasını yenileyip `.env.local` içindeki `DATABASE_URL_DIRECT` değerini değiştir. `.claude/settings.json` içine `Read(.env.local)` yasağını geri ekle
- Neon'da denenmedi · `pnpm test:db:neon`, ayrı test dalı ve `TEST_DATABASE_URL` gerekir. O zamana kadar `db:preflight` yalnız bu anahtar için hata verir
- Bağlanacak · Faz 10 `lockMatch` ve `recordEvents` ile yazar, `command_receipts` hazır. Better Auth adaptörü şema adlarını aynen bekler
- Bekleyen kontroller · Sesler kulakla onaylanmadı (`/onizleme/ses`). Gerçek iPhone'da ses, dokunma ve kare hızı ölçülmedi. CI ilk push'ta denenecek
- Sonraki komut · `/tavla-faz 09`
