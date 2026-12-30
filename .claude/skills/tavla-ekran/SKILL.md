---
name: tavla-ekran
description: Ekranı veya animasyonu gerçek tarayıcıda görerek, ölçerek doğrulama. Arayüz, 3D sahne veya metin değişince ve ekran görüntüsü istenince kullan.
allowed-tools: Bash(node scripts/ekran.mjs *), Bash(pnpm shots *), Bash(pnpm -s shots *)
---
Yeni Playwright betiği yazma, `pnpm -s shots` aynı işi tek satırda yapar. Eksik bir yeteneği scratchpad'e değil `scripts/ekran-adim.mjs` dosyasına ekle.

```bash
pnpm -s shots --yol "/onizleme/lobi" --boyut 320x568,390x844,844x390 --adim "tikla:Ayarlar|Настройки; bekle:400" --denetle --ad ayar
pnpm -s shots --yol "/onizleme/oyun?zar=61" --boyut 390x844 --dil tr --adim "tikla:Zar at; bekle:2000; masa:24; bekle:500; masa:18" --anlar 0,100,200,300 --ad pul
pnpm -s shots --yol "/onizleme/profil" --resimsiz --denetle --olc "header,dialog[open]" --motor webkit
```

- Adımlar: `tikla:Ad|Имя` veya `tikla:css=…`, `yaz:Etiket=metin`, `bas:Escape`, `kaydir:600`, `bekle:ms`, `masa:hane`, `surukle:x,y>x,y`. İstek yanıtı gerekiyorsa `--sahte dosya.json`, iki oyuncu yan yana `--cift`. Kalanlar `scripts/ekran.mjs` başındadır.
- Birden çok tur olacaksa `next dev`i bir kez arka planda aç, `--url http://localhost:<port>` ver, iş bitince yalnız onu kapat.

1. Önce metin: `--resimsiz --denetle` ve gerekiyorsa `--olc`. Taşma, kesik metin, küçük düğme ve konsol hatası görüntü açmadan çıkar. Bunları düzelt.
2. Sonra tek birleşik görüntü. Tasarımı, 3D'yi ve hareketi kendin aç ve değerlendir, kararı metin ölçüsüne bırakma.
3. Tasarım oturunca boyut ve dil taramasını (320 px, 390 px, yatay, TR ve RU) `gorsel-kontrol` ajanına ver: görüntü yolları ve kontrol listesi. Bildirdiği hatayı düzeltmeden önce o kareye kendin bak.
4. Aynı görüntüyü değişiklik olmadan yeniden açma. Gerçek telefonda denenmeyeni denenmiş yazma.
