---
name: tavla-kontrol
description: Tek fazın kabul koşullarını kod değiştirmeden kontrol eder.
argument-hint: "[01-16]"
disable-model-invocation: true
allowed-tools: Bash(node scripts/faz.mjs *)
---
Hedef `$ARGUMENTS`. Yalnız 01–16 arasında iki rakam kabul et. Başka girdiyi çalıştırma.

!`node scripts/faz.mjs "$ARGUMENTS"`

- Yukarıdaki fazın kabul kısmını, ilgili dosyaları ve test komutlarını incele. Faz dosyasını yeniden okuma. Yeri `node scripts/harita.mjs <yol>` ile bul.
- Kod, belge veya canlı veri değiştirme. Kapsam içindeki yerel kontrolleri çalıştır. Harici gönderim ve deploy yapma.
- Başarısız ve doğrulanamayan maddeleri ayır. Önemli bulguya dosya ve satır ekle. En çok 8 satırda Türkçe raporla.
