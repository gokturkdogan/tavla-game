# Yayın öncesi kalite kaydı

Her alan tek satır. "Emülasyon", Playwright'ın Chromium ve WebKit telefon profilleridir, gerçek telefon değildir. Ham loglar `.artifacts/` altında kalır.

## Alanlar

| Alan | Durum | Kanıt |
| --- | --- | --- |
| Oyun | Geçti | Zorunlu zar, açılış, kırık, pas, toplama ve üç bitiş motor testinde. Süre, teslim, geri alma ve rövanş iki oturumla üretim derlemesinde. Üç sonuç ekranı her boyutta sığar |
| Ağ | Geçti (yerel) | İki ayrı oturum, iki sekme, kopma, gecikme, kayıp yanıt ve sürüm çakışması. Gerçek Ably denenmedi |
| Erişim | Geçti | Yanlış, süresi dolan ve tekrar kullanılan kod, kapanan oturum, üçüncü kişi, davet süresi ve istek sınırları gerçek PostgreSQL ile. Gerçek kod e-postası denenmedi |
| Dil | Geçti | İki katalog eşit, e-postalar iki dilde, Rusça 1/2/5/11/21 çoğulları. 404 ve sunucu hatası İngilizceydi, iki dilli ekran oldu |
| Görüntü | Geçti (emülasyon) | 320×568, 360×800, 390×844, 430×932, 844×390, 820×1180, 1180×820, 1280×800. Siyah pul parlayıp beyaza benziyordu, malzeme düzeltildi ve parlaklığı testle ölçülür |
| Erişilebilirlik | Geçti (otomatik) | axe ile WCAG 2.2 AA, iki dilde sıfır ihlal. Klavye odağı her durakta görünür. Ekran okuyucuyla elle denenmedi |
| PWA | Geçti (emülasyon) | Önbellekte yalnız genel dosyalar, yenileme, geri dönüş ve hesap değişimi. Gerçek telefon listesi [PWA.md](PWA.md) |
| Veri | Geçti (yerel) | Migration tekrarı, yarışlar, kilitler. Yedekten dönüş: birebir aynı içerik, kısıt ve rol. Oyun sürerken alınan yedek de tutarlı |
| Güvenlik | Geçti | Tek kullanımlık betik izniyle CSP, `unsafe-inline` ve joker adres yok. İstemci paketi, Git geçmişi ve hata yanıtında sır yok. Sayfa hatası oturum belirtecini loga yazıyordu, artık yalnız hata kodu yazılır |

## Ölçümler

Ortam: Apple M4 Pro, macOS, `next start`, yerel PostgreSQL 18. Yinelemek için `pnpm olcum`.

| Ölçüm | Sonuç | Hedef |
| --- | --- | --- |
| Giriş sayfası, soğuk aktarım (gzip) | 361 KB, betik 177 KB, Three.js yok | Three.js yok |
| Masa, soğuk aktarım (gzip) | 411 KB, betik 340 KB | 4 MB altı |
| Kare süresi, ekran kartı, 1×/4×/6× yavaş işlemci | p50 16,7 ms, p95 16,8 ms, 60 FPS (824×1678) | 60 FPS'ye yakın |
| Kare süresi, ekran kartsız yazılım çizici | Hareketin ikinci yarısında p50 67 ms, p95 yaklaşık 300 ms, 15 FPS. Kalite üç koşuda da en alt basamağa indi (412×839) | Yalnız kötü durum örneği |
| Boşta çizim | 0 kare | 0 |
| On kez masaya giriş ve çıkış | Açık WebGL bağlamı, doku ve tampon 0. Dinleyici, DOM ve ses düğümü sabit | Birikme yok |
| Rakibe ulaşma, sorgulu mod p50 / p95 | 1308 / 2128 ms | Yerel değer |
| Rakibe ulaşma, bildirimli mod p50 / p95 | 53 / 74 ms | Yerel değer, sağlayıcı taklit |
| Komut ve sürüm sorgusu p95 | 38 ms ve 21 ms | Yerel değer |

Yavaşlatma yalnız işlemciyi yavaşlatır, telefonun ekran kartını taklit etmez. Bu yüzden 60 FPS satırı telefon sonucu sayılmaz.

Yavaş cihazda çözünürlük ve gölge, hareket bitince ölçülen kare süresine göre üç basamak iner. Düşük güç modu gibi 30 FPS sınırında inmek işe yaramazsa ilk görüntüye döner.

## Yayın kontrolü

| Konu | Durum |
| --- | --- |
| Orta sınıf fiziksel telefonda 30 FPS | Ölçülmedi, telefon yok |
| Gerçek iOS Safari ve Android Chrome | Denenmedi, telefon yok |
| Aynı bölgede p50/p95 güncelleme gecikmesi | Ölçülmedi, canlı adres ve iki gerçek hesap gerekir. Bölgeler eşlendi: Neon `eu-central-1`, fonksiyon `fra1` |
| Tavla adı ve harfsiz logo | Geçti. Metinler testle, amblem 16–512 pikselde ayrı görsel denetimle |
| Preview'ın canlı veritabanından ayrılması | Geçti (yerel). `PREVIEW_DATABASE_URL` yokken giriş 503, logda yalnız anahtar adı |
| Canlı sitede iki cihazla maç | Denenmedi, adres verilmedi |
| Gerçek Ably ve gerçek kod e-postası | Denenmedi, hesap ve gönderim gerekir |
| Neon'da yedekten dönüş | Denenmedi, yalnız yerel sunucuda yapıldı |
| `repo:check` ve bir `test:repo` testi | Başarısız, `.claude/settings.json` içinde `.env` okuma yasağı yok. CI bu yüzden geçmez |
