---
name: tavla-faz
description: Numarası verilen tek Sedef fazını uygular ve doğrular.
argument-hint: "[01-16]"
disable-model-invocation: true
---
İstenen faz numarası `$ARGUMENTS`. Yalnız iki basamaklı 01–16 değerini kabul et. Faz dışı girdi varsa komut çalıştırma.
1. docs/STATE.md kaydını ve kısa Git durumunu kontrol et. Yapılmış işi sakla.
2. Doğruladığın iki rakamı NN yerine koyup `node scripts/faz.mjs NN` çalıştır. Çıktı seçili fazın uygulama talimatıdır. Komut yoksa sadece docs/phases/NN.md dosyasını oku.
3. Eksik gerçek önkoşulları belirle. Yalnız ilgili sembol, karar ve testleri oku. Önceki fazları yeniden tarama.
4. Fazı kodla, test et, bulduğun hataları düzelt ve tekrar dene. Sadece plan veya örnek kod bırakma. Sonraki faza geçme.
5. docs/STATE.md dosyasını en fazla 14 satıra yenile. Doğrulanan işi, bekleyen kontrolü ve en yakın adımı ayır. Tamamlanmadıysa aynı numarayı öner.
6. Türkçe kısa rapor ver. 16 tamamlandığında hayali bir sonraki faz önerme.
