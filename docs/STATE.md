# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05
- Yollar · src/scene/{layout,camera,table,checkers,environment,textures,noise,mesh-builder,table-scene}.ts, src/ui/table-canvas.tsx, src/app/onizleme/masa, scripts/{onizleme,marka/masa}.mjs, tests/scene, tests/e2e/masa.onizleme.spec.ts
- Doğrulandı · Kontroller, derleme ve E2E (ekran kartı ve yazılım çiziciyle). Pul çakışması, köşe izdüşümü, boşta çizim, kaynak sızıntısı, bağlam kaybı ve WebGL yokluğu testte. İki oyuncu yönü 320×568, 390×844, 844×390 ve 1440×900 boyutlarında incelendi
- Ölçüm · En çok 20 çizim çağrısı, 88 bin üçgen. Gerçek telefonda kare hızı ölçülmedi
- Bilgi · Sahne değişince `pnpm marka:masa` ile lobi görselini yenile. Zar yok, faz 06'da eklenecek
- Bağlanacak · Seçim, zar ve hamle arayüzü faz 06 (`playSteps`, `slotOf`, `toPixels`), sunucu maçı faz 10
- Açık · CI ilk push'ta denenecek. Çentik testi WebKit'te atlanıyor. 3D masa WebKit'te bir kez elle açıldı, testleri Chromium'da. Gerçek iPhone'da bakılacak
- Kullanıcı kontrolü bekliyor · `pnpm dev`, ardından /onizleme/masa, /onizleme/marka, /onizleme/giris, /onizleme/lobi
- Dış bağımlılık · 06–07 için Neon veya e-posta anahtarı gerekmez
- Sonraki komut · `/tavla-faz 06`
