---
paths:
  - "tests/**"
  - "src/**/*.test.*"
  - "src/**/*.spec.*"
  - "scripts/*.test.mjs"
---
# Kanıt
- Her hata için önce küçük, tekrarlanabilir bir test. Gerçek oyuncu verisi ve canlı veritabanı kullanma.
- Yarış testlerinde bağımsız oturumlar ve gerçek transaction kullan. Zamanı ve zarları yalnız test sınırında denetle.
- Uzun raporlar .artifacts/ altında kalır. Çıkış kodunu, özet sayıları ve ilk anlamlı hatayı bildir.
- Çalıştırılmayan, atlanan ve başarısız kontrolleri geçti diye yazma.
