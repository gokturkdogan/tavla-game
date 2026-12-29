# Kurulum, önbellek ve telefon davranışı

Oyun tarayıcıdan kurmadan oynanır. Ana ekrandan açılan uygulama aynı sayfalardır, ayrı bir sürüm değildir.

## Önbellekte ne var

Servis çalışanı `/sw.js` adresindedir. Kaynağı `src/pwa/worker.js`, izin listesi `src/pwa/policy.ts` dosyasındadır.

| Saklanır | Saklanmaz |
| --- | --- |
| Çevrimdışı ekran (`/cevrimdisi`), dört uygulama simgesi, masa görseli, 16 avatar | Sayfaların HTML'i, RSC yanıtları, bütün `/api` uçları |
| İki yazı tipi, ilk kullanımda | JS ve CSS parçaları, POST istekleri, başka adresler |

- Sayfa her zaman ağdan gelir. Ağ yoksa hangi adres açılırsa açılsın aynı genel çevrimdışı ekran görünür. Bu ekran kendi dilini çerezden veya tarayıcıdan seçer, ağ gelince sayfayı yeniden yükler.
- Çevrimdışı hamle kuyruğu yoktur. Süren maçta bağlantı koparsa tahta kilitlenir. Yanıtı belirsiz tek komut aynı kimlikle yeniden sorulur, ikinci kez uygulanmaz ([CANLI](CANLI.md)).
- Çıkışta sekmedeki bütün `sedef-*` kayıtları silinir ve sayfa baştan yüklenir. Oturum kendiliğinden biterse yalnız davet kodu kalır, çünkü oyuncuya ait değildir.
- Yeni bir dosya saklanacaksa izin listesine eklenir. Oyuncuya, maça veya oturuma göre değişen hiçbir yanıt eklenmez.

## Yeni sürüm

Sürüm her derlemede değişir: Vercel'de commit, yerelde derleme anı. İstenirse `SEDEF_SURUM` ile verilir. Aynı değer hem sayfada hem çalışandadır.

1. Yeni çalışan arka planda iner ve bekler, eskisi görevde kalır.
2. Sayfa zaten yeni sürümden açıldıysa çalışan sessizce değişir.
3. Sayfa eskiyse giriş, lobi ve profil ekranlarında “Yeni sürüm hazır · Yenile” çıkar. Süren maçta çıkmaz, maç bitince görünür.
4. Yenileme yalnız o sekmeyi yeniden yükler, eski önbellek silinir.

## Kurulum

| Tarayıcı | Lobide görünen |
| --- | --- |
| Chrome, Edge ve kurulum teklif eden diğerleri | “Uygulamayı yükle”, tarayıcının kendi penceresini açar |
| iPhone ve iPad tarayıcıları | “Ana ekrana ekle”, paylaş menüsünü üç adımda anlatır |
| Uygulama olarak açılmış oyun, uygulama içi tarayıcılar ve teklif vermeyenler | Hiçbir şey |

Uygulama kimliği `/` değeridir. Değişirse telefon onu başka bir uygulama sayar.

## 3D açılmazsa

WebGL2 yoksa veya ekran kartı bağlamı art arda dört kez kaybolursa aynı maç sade tahtada sürer. Hamle, zar ve süre yine sunucudan gelir. 3D parçası inmediyse masa dört kez daha denenir, gelince sade tahtanın yerini alır. Arka planda kaybolan bağlam oyuncu dönünce son tahtayla kurulur.

## Doğrulama

Otomatik testler: `pnpm test:e2e pwa.spec`, `pnpm test:e2e onizleme --project=onizleme`, `pnpm test:e2e:db pwa.spec`.

| Ortam | Ne denendi | Durum |
| --- | --- | --- |
| Chromium, Pixel 7 emülasyonu | Manifest, simgeler, önbellek içeriği, çevrimdışı ekran, güncelleme, çıkış, sade tahta | Geçti |
| WebKit, iPhone 15 emülasyonu | Aynıları, CDP isteyen kurulabilirlik denetimi dışında | Geçti |
| Gerçek masaüstü Chrome 159, macOS | Kurulabilirlik hatası yok, kimlik `/`, kurulum teklifi geldi | Geçti |
| Gerçek Android Chrome | Kurulum, simge, tam ekran, geri tuşu | Denenmedi |
| Gerçek iOS Safari | Ana ekrana ekleme, tam ekran, çentik, arka plan | Denenmedi |

Emülasyon ekran boyutunu ve dokunmayı taklit eder, kurulum penceresini, ana ekranı ve işletim sisteminin sekmeyi kapatmasını taklit etmez.

### Gerçek telefonda bakılacaklar

HTTPS adresi gerekir, yayındaki veya önizlemedeki Vercel adresi yeterlidir.

1. Lobide kurulum bağlantısını izle, simge ana ekrana “Tavla” adıyla gelsin. Android'de simge daireye tam otursun.
2. Simgeden aç. Adres çubuğu görünmesin, üst satır çentiğin ve saatin altında kalmasın, kurulum bağlantısı kaybolsun.
3. iPhone'da ilk açılışta giriş istenirse giriş yap, kapatıp aç, oturum kalsın.
4. Maçta telefonu yan çevir, başka uygulamaya geçip bir dakika sonra dön. Tahta son hâliyle gelsin.
5. Maçta uçak modunu aç. Tahta kilitlensin ve kopukluğu yazsın. Uygulamayı kapatıp aç, çevrimdışı ekran gelsin. Uçak modunu kapat, maç sunucudaki hâliyle açılsın.
6. Android'de geri tuşu maçtan lobiye dönsün, “Maça dön” çalışsın.
7. Giriş ekranında klavye açıkken alan ve düğme görünsün.
8. İki parmak ve çift dokunuş hiçbir ekranı büyütmesin. Sayfa uçlarda esnemesin, aşağı çekince yenilenmesin, uzun listeler ve açık pencereler kaysın.
