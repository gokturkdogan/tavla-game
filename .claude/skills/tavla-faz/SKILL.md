---
name: tavla-faz
description: Numarası verilen tek Tavla fazını uygular ve doğrular.
argument-hint: "[01-16]"
disable-model-invocation: true
allowed-tools: Bash(node scripts/faz.mjs *)
---
İstenen faz numarası `$ARGUMENTS`. Yalnız iki basamaklı 01–16 değerini kabul et. Faz dışı girdi varsa komut çalıştırma.

## Durum
!`cat docs/STATE.md`

## Git
!`git status --short | head -20`

## Faz
!`node scripts/faz.mjs "$ARGUMENTS"`

## Adımlar
1. Yukarıdaki durum, Git özeti ve faz metni günceldir. Aynı dosyaları yeniden okuma. Yapılmış işi sakla.
2. Faz bölümü seçili fazın uygulama talimatıdır. Boş veya hatalıysa sadece docs/phases/NN.md dosyasını oku.
3. Eksik gerçek önkoşulları belirle. Kararları `node scripts/konu.mjs <konu>`, kodu `node scripts/harita.mjs <yol>` ile bul, yalnız ilgili aralığı ve testleri oku. Önceki fazları yeniden tarama.
4. Fazı kodla, `pnpm -s check:degisen` ve hedefli testle dene, bulduğun hataları düzelt, sonunda `pnpm -s check` koş. Görünen değişiklikte `tavla-ekran` skill'ini kullan. Sadece plan veya örnek kod bırakma. Sonraki faza geçme.
5. docs/STATE.md dosyasını en fazla 14 satıra yenile. Doğrulanan işi, bekleyen kontrolü ve en yakın adımı ayır. Tamamlanmadıysa aynı numarayı öner.
6. Türkçe kısa rapor ver. Kabul geçtiyse bu fazın dosyaları için tek commit mesajı öner. Onay gelmeden commit atma. 16 tamamlandığında hayali bir sonraki faz önerme.
