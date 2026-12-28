---
paths:
  - "src/scene/**"
  - "src/audio/**"
  - "public/models/**"
  - "public/audio/**"
---
# 3D ve ses
- Oyun sonucu motorundur. Kamera, fizik, ses ve animasyon durum üretmez.
- Tek canvas, ortak kaynaklar, kontrollü DPR, boşta çizimi durdur, çıkışta GPU ve ses kaynaklarını bırak.
- Dokunma ve izdüşümü iki oyuncu yönünde test et. Yatay ve dikey küçük ekranı görsel incele.
- Ses ilk kullanıcı jestinden sonra açılır. Sessiz mod, arka plan ve azaltılmış hareket korunur.
