# Çalışma durumu

- Tamamlanan fazlar · 01–15. Faz 16 kodda ve belgede bitti, canlı doğrulaması bekliyor
- Yollar · scripts/marka/{amblem,afis}.mjs, tests/tanitim, playwright.tanitim.config.ts, docs/{DEPLOY,GELISTIRICI}.md, docs/media, vercel.json, src/server/env.ts
- Doğrulandı · 307 birim, 149 veritabanı, 160 ekran testi (4 atlandı), üretim derlemesinde 64 hesaplı tarayıcı testi (3 atlandı). Ad iki dilde Tavla, eski ad hiçbir metinde yok. Amblemde harf görülmedi (ayrı görsel denetim). README iki temada, şemalar ve kayıtlarla çizildi
- Gerçek tarayıcı · Masaüstü Chrome 159 oyunu kurulabilir sayar ve teklif eder. Gerçek iOS Safari ve Android Chrome denenmedi, bu makinede telefon veya emülatör yok. Liste docs/PWA.md içinde
- Bekliyor · Canlıda iki cihazla kod e-postası, davet, hızlı eşleşme, maç sonu ve simge. Fonksiyonun `fra1` bölgesinde açılması. Aynı bölge gecikmesi, gerçek Ably, `pnpm test:db:neon`. README'ye canlı oyun bağlantısı
- Başarısız · `repo:check` ve `test:repo`, çünkü `.claude/settings.json` içinde `.env` okuma yasakları yok. CI bu yüzden geçmez
- Kullanıcı yapacak · Canlı adresi ver. `.env` okuma yasaklarını geri ekle. `neondb_owner` parolasını yenileyip yalnız `.env.local` içindeki `DATABASE_URL_DIRECT` değerini değiştir. Preview istersen ayrı Neon dalı ve `PREVIEW_DATABASE_URL` (docs/DEPLOY.md)
- Yayın · Kullanıcı yayında olduğunu bildirdi, adres verilmedi, canlı site denetlenmedi. Neon salt okunur denetlendi: `eu-central-1`, 2 migration uygulanmış, 0 bekliyor, `sedef_app` yetkisi doğru. Preview canlı veritabanını açamaz, yerelde sınandı
- Anahtarsız deneme · `pnpm dev:yerel`, Docker ister. Kodlar `/onizleme/posta` sayfasında. İki oyuncu için iki ayrı tarayıcı profili aç
- Bekleyen kontroller · Gerçek iPhone'da kurulum, arka plan, paylaşım, ses, dokunma ve kare hızı. Sesler kulakla onaylanmadı (`/onizleme/ses`). CI ilk push'ta denenecek
- Sonraki komut · Canlı adresle `/tavla-faz 16`
