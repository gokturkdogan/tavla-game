# Tavla · Claude Code
Mobil öncelikli, tarayıcıdan oynanan iki kişilik 3D tavla PWA. Türkçe ve Rusça.
Three.js, Next.js, TypeScript, Neon PostgreSQL ve Vercel. Kullanıcıya Türkçe yaz.

## Çalışma biçimi
- Kullanıcının seçtiği tek fazı uygula. Önce docs/STATE.md, ardından sadece o faz.
- Faz için node scripts/faz.mjs NN kullan. Çıktı geldiyse aynı dosyayı tekrar okuma.
- Tüm planı, geçmişi veya repo ağacını topluca yükleme. Önce dosya adı ve sembol ara.
- Yalnız ilgili kararları ve testleri aç. İlgisiz dosyaları değiştirme. Mevcut işi koru.
- Varsayılan tek oturum. Gereksiz ajan, MCP sorgusu, geniş diff ve uzun log üretme.
- Sunucu zar, saat, hamle ve sonuçta tek otorite. E-posta ve sırları asla ifşa etme.
- .env.example dışındaki gizli ayar dosyalarını okuma. Gereken anahtar adlarını söyle.
- Kullanıcı açıkça istemedikçe commit, push, canlı DDL, deploy veya ücretli işlem yapma.
- Önce hedefli testi, faz sonunda ilgili kontrolleri çalıştır. Hata çıkış kodunu koru.
- Başlangıç kontrolü node scripts/repo-check.mjs. Uygulama komutları package.json'da.
- docs/STATE.md kaydını güncelle. Kalıcı karar değişirse docs/DECISIONS.md'yi düzelt.
- Rapor en çok 8 satır. Sonuç, kanıt, eksik, sıradaki komut. Sonraki fazı başlatma.

## Compact instructions
Sadece geçerli fazı, değişen yolları, doğrulama durumunu, engeli ve ilk açık işi koru.
