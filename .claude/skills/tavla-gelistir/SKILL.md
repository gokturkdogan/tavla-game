---
name: tavla-gelistir
description: Faz dışı özellik, tasarım değişikliği veya hata düzeltmesi. Kullanıcı oyuna bir şey eklenmesini, değişmesini ya da düzelmesini isteyince kullan.
allowed-tools: Bash(node scripts/konu.mjs), Bash(node scripts/konu.mjs *), Bash(node scripts/harita.mjs *)
---
## Durum
!`cat docs/STATE.md`

## Git
!`git status --short | head -20`

## Konular
!`node scripts/konu.mjs`

## Adımlar
1. Yukarısı günceldir, yeniden okuma. Sonucu değiştirecek bir belirsizlik varsa tek seferde sor, yoksa varsayımını bir cümleyle yaz ve başla.
2. İlgili konuyu `node scripts/konu.mjs <konu>` ile aç. Yeri `node scripts/harita.mjs <yol>` veya `-s <sembol>` ile bul, dosyada yalnız o aralığı oku. Değiştireceğin işlevin tamamını ve onu çağıran yerleri `grep -rn` ile mutlaka gör.
3. Sıra: ortak modül ve kural, şema, sunucu, TR ve RU metin, ekran, test. Her hata ve kural için test yaz. Dükkân ürünü, ikram veya söz ekleniyorsa `tavla-urun` skill'ini kullan.
4. Ara kontrol `pnpm -s check:degisen`. Şema veya sunucu sorgusu değiştiyse `pnpm -s test:db tests/db/<konu>.db.ts`. Görünen bir şey değiştiyse `tavla-ekran` skill'i.
5. Bitirirken `pnpm -s check`, ardından etkilenen `pnpm -s test:e2e <dosya>`, hesap veya maç akışı değiştiyse `pnpm -s test:e2e:db`. İki tarayıcı takımını ve `test:db`'yi aynı anda koşma, süre testleri yanıltıcı kalır. Kalan testi son commit'te de dene, eski hataysa öyle bildir.
6. docs/STATE.md satırlarını güncelle. Yeni yol docs/YOLLAR.md'ye, kalıcı karar docs/DECISIONS.md'ye. Rapor en çok 8 satır: sonuç, kanıt, eksik. Bekleyen migration varsa canlıya koddan önce uygulanması gerektiğini yaz ve tek commit mesajı öner.
