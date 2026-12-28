---
paths:
  - "src/server/db/**"
  - "drizzle/**"
  - "drizzle.config.*"
  - "scripts/db/**"
---
# Neon ve Drizzle
- Çalışma bağlantısı pooled, migration bağlantısı direct. Sırları yalnız çalışma ortamından tüket.
- Hedefi önce salt okunur kontrol et. Test verisini sadece izole test ortamında tut.
- Sürümlü SQL üret, farkı incele. Uygulanmış migration'ı değiştirme. Otomatik push, drop veya reset yapma.
- Aynı maçtaki yazmaları kilitle. Veri bütünlüğünü benzersiz indeksler ve kısıtlarla da koru.
