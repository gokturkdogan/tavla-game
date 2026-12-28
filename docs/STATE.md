# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04
- Yollar · src/game/{board,moves,game,codec,index}.ts, tests/game/{kurallar,sinama}.test.ts, tests/game/{sinama,kahin,yardimci}.ts, src/i18n/messages/mac.ts (kazanma adları), eslint.config.mjs (motor saflığı)
- Doğrulandı · Kontroller ve derleme. Zorunlu altı pozisyon iki renkte, 24 tohumlu elde 4.490 durum bağımsız ikinci çözümle karşılaştırıldı. Motora bilerek konan 14 hatanın hepsi yakalandı
- Bilgi · Kırılan tohum `.artifacts/motor/tohum-N.json` dökümü bırakır, `MOTOR_TOHUM=N pnpm test sinama` ile tek başına denenir
- Bağlanacak · Sahne faz 05, hamle ve zar arayüzü faz 06 (`playSteps` taslağı), sunucu maçı faz 10 (`applyAction`, `parseAction`)
- Açık · CI ilk push'ta denenecek. Çentik testi WebKit'te atlanıyor, gerçek iPhone'da bakılacak
- Kullanıcı kontrolü bekliyor · Marka, avatar ve ekranların beğenisi: `pnpm dev`, ardından /onizleme/marka, /onizleme/giris, /onizleme/lobi
- Dış bağımlılık · 05–07 için Neon veya e-posta anahtarı gerekmez
- Sonraki komut · `/tavla-faz 05`
