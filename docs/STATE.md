# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06, 07 (kod ve testler tamam, sesler kulakla onaylanmadı)
- Yollar · src/audio, src/scene/{contact,checker-layer,dice,camera,table-scene}.ts, src/ui/{sound-menu,use-sound,table-handoff,table-canvas}, src/ui/match/{match-table,match-intro,cues}, src/app/onizleme/{ses,gecis}, tests/audio, tests/scene/{temas,gecis}.test.ts, tests/e2e/ses.onizleme.spec.ts
- Doğrulandı · İlk dokunuş öncesi sessizlik, kalıcı sessiz mod, arka plan ve dönüş, iOS kesintisi (sahte bağlamla), sekiz zar teması, yinelenen olay, tepe sınırı, azaltılmış hareket ve lobi–maç geçişi testte. WebKit'te ses bağlamı dokunuşla açıldı
- İşitsel onay bekliyor · Sesler yalnız ölçümle ayrıldı. `/onizleme/ses` sayfasında telefonda ve kulaklıkla dinlenecek
- Kullanıcı kontrolü bekliyor · `pnpm dev`, ardından /onizleme/ses, /onizleme/gecis, /onizleme/oyun. Telefonda `http://<bilgisayar-ip>:3000`
- Bağlanacak · `MatchTable` için `players` ve `announce` faz 11 eşleşmesinde, `id` sunucu maçında gerçek kimlikle verilir
- Açık · CI ilk push'ta denenecek. Oyun testleri Chromium'da. Gerçek iPhone'da ses, dokunma ve kare hızı ölçülmedi
- Dış bağımlılık · Faz 08 için gizli ayarda `DATABASE_URL`, `DATABASE_URL_DIRECT` ve `TEST_DATABASE_URL` gerekir. Paylaşılan eski bağlantı kullanılmaz
- Sonraki komut · `/tavla-faz 08`
