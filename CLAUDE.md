# Tavla · Claude Code
Mobil öncelikli, tarayıcıdan oynanan iki kişilik 3D tavla PWA. Türkçe ve Rusça.
Three.js, Next.js, TypeScript, Neon PostgreSQL ve Vercel. Kullanıcıya Türkçe yaz.

## Çalışma biçimi
- Faz dışı iş tavla-gelistir, faz /tavla-faz NN ile yürür. Skill'in getirdiğini yeniden okuma.
- Konunun yolları ve kararları: node scripts/konu.mjs <konu>. Listesi argümansız gelir.
- Dosyayı bütün okuma. node scripts/harita.mjs <yol> satır aralığını, -s <ad> kodu verir.
- Değiştireceğin işlevi baştan sona, çağıranlarını grep ile mutlaka gör. Emin değilsen oku.
- Ekrana pnpm -s shots ile bak, yeni Playwright betiği yazma. Örnekler tavla-ekran içinde.
- Yalnız ilgili kararları ve testleri aç. İlgisiz dosyaları değiştirme. Mevcut işi koru.
- Varsayılan tek oturum. Gereksiz ajan, MCP sorgusu, geniş diff ve uzun log üretme.
- Sunucu zar, saat, hamle ve sonuçta tek otorite. E-posta ve sırları asla ifşa etme.
- .env.example dışındaki gizli ayar dosyalarını okuma. Gereken anahtar adlarını söyle.
- Kullanıcı açıkça istemedikçe commit, push, canlı DDL, deploy veya ücretli işlem yapma.
- Önce hedefli test ve pnpm -s check:degisen, iş sonunda pnpm -s check. Çıkış kodunu koru.
- Başlangıç kontrolü node scripts/repo-check.mjs. Uygulama komutları package.json'da.
- İş bitince docs/STATE.md, yeni yolda docs/YOLLAR.md, kalıcı kararda docs/DECISIONS.md.
- Rapor en çok 8 satır. Sonuç, kanıt, eksik, sıradaki komut. Sonraki fazı başlatma.

## Compact instructions
Sadece geçerli fazı, değişen yolları, doğrulama durumunu, engeli ve ilk açık işi koru.
