---
name: tavla-kontrol
description: Tek fazın kabul koşullarını kod değiştirmeden kontrol eder.
argument-hint: "[01-16]"
disable-model-invocation: true
---
Hedef `$ARGUMENTS`. Yalnız 01–16 arasında iki rakam kabul et. Başka girdiyi çalıştırma.
- Geçerli NN ile `node scripts/faz.mjs NN` çalıştır. Kabul kısmını, ilgili dosyaları ve test komutlarını incele.
- Kod, belge veya canlı veri değiştirme. Kapsam içindeki yerel kontrolleri çalıştır. Harici gönderim ve deploy yapma.
- Başarısız ve doğrulanamayan maddeleri ayır. Önemli bulguya dosya ve satır ekle. En çok 8 satırda Türkçe raporla.
