# Çalışma durumu

- Tamamlanan fazlar · 01, 02, 03, 04, 05, 06
- Yollar · src/play/draft.ts, src/scene/{picking,path,checker-layer,dice,dice-motion,marks,table-scene}.ts, src/ui/match, src/ui/table-canvas.tsx, src/app/onizleme/oyun, scripts/hareket.mjs, tests/{play,scene}, tests/e2e/oyun.onizleme.spec.ts
- Doğrulandı · 36 zar çifti, iki yönde 24/24 hane, pul ve zar çarpışması, dokunma, sürükleme, kesinti, geri alma, bar, pas, yol sorusu, toplama ve açılıştan sona tam el testte. Ekranlar 320×568, 390×844, 844×390 ve 1440×900 boyutlarında incelendi
- Bilgi · `/onizleme/oyun?sahne=kirik|toplama|kapali|ikiyol|son&zar=31,66&bakis=A|B|sira&gecikme=800`. Hareket kareleri `pnpm shots:hareket`
- Bağlanacak · Ses faz 07, sunucu maçı faz 10 (`MatchTable` aynı kalır, `useLocalMatch` yerini sunucu durumuna bırakır)
- Açık · CI ilk push'ta denenecek. Oyun testleri Chromium'da, WebKit'te bir hamle elle denendi. Gerçek telefonda dokunma ve kare hızı ölçülmedi
- Kullanıcı kontrolü bekliyor · `pnpm dev`, telefonda aynı ağdan `http://<bilgisayar-ip>:3000/onizleme/oyun`
- Dış bağımlılık · 07 için Neon veya e-posta anahtarı gerekmez
- Sonraki komut · `/tavla-faz 07`
