---
paths:
  - "src/server/**"
  - "src/app/api/**"
  - "src/auth/**"
---
# Sunucu
- Kimlik ve oyuncu üyeliğini sunucuda doğrula. Girdiyi şemayla sınırla, çıktıyı izin listesiyle seç.
- Değişikliklerde güvenilir Origin ve CSRF korumasını, ortak istek sınırını ve güvenli çerezleri uygula.
- Zar ve saat sunucuda. Sürüm, tekillik ve transaction denetimi zorunlu. Bildirimi commit sonrası yayınla.
- Kimlik, maç, davet ve profil yanıtlarında no-store kullan. OTP, e-posta, sır ve oturumu loglama.
