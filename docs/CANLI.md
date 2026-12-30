# Canlı eşitleme

İki mod aynı ekran ve aynı HTTP uçlarıyla çalışır. Fark yalnız güncel hâlin ne zaman sorulduğudur.

| | Temel mod | Sağlayıcılı mod |
| --- | --- | --- |
| Koşul | `ABLY_API_KEY` boş | `ABLY_API_KEY` dolu |
| Rakibi bekleyen ekran | 1,5–2,5 saniyede bir sorar | Bildirim gelince sorar |
| Sırası gelen ekran | Yaklaşık 5 saniyede bir | Bildirim gelince |
| Eşleşme, davet ve rövanş | Yaklaşık 3 saniyede bir | Bildirim gelince |
| Arkadaşlık isteği ve gelen maç daveti | Yaklaşık 15 saniyede bir ve odaklanınca | Bildirim gelince |
| Tutarlılık denetimi | Gerekmez | Yaklaşık 15 saniyede bir, odaklanınca ve yeniden bağlanınca |
| Kanal koparsa | | Temel moda döner |

Yanıt üç saniyeyi geçerse veya bir istek kaybolursa ekran bağlantının zayıf olduğunu yazar, oyun sürer. Üst üste ikinci kayıpta veya tarayıcı çevrimdışı deyince kopuk sayar ve yeni karar almaz.

Gizli sekme iki modda da sormaz. Lobide bekleyiş yoksa düzenli sorgu yoktur.

## Ölçüm

Yerel üretim derlemesi, geçici PostgreSQL, Chromium ve WebKit. Tarayıcı ekran kartı kullanmadan çizer, yük altında hareketler uzar. Neon ve gerçek mobil ağ ölçülmedi. Değerler `pnpm test:e2e:db esitleme.spec` ile `.artifacts/olcum/esitleme.txt` dosyasına yeniden yazılır.

| Ölçü | Değer |
| --- | --- |
| Değişiklik yokken yanıt gövdesi | 34 bayt |
| Bir sorgunun SQL sayısı | 3 (oturum, kullanıcı, sürüm) |
| Bekleyen ekran, 20 saniyede | 10 sorgu |
| Sırası gelen ekran, 20 saniyede | 4–5 sorgu |
| Arka plandan dönüşte son sürüm | 1 saniyeden kısa |
| Kesinti bitince ilk sorgu | 5 milisaniye içinde |
| Kesinti bitince son sürüm ekranda | 3–5 saniye, kaçan üç hareketin oynatılması dahil |
| Kaybolan bildirimin telafisi | 10–15 saniye |
| Ably istemci paketi | 52 KB gzip, yalnız sağlayıcı açıkken iner |

Hesap: iki ekran birlikte dakikada yaklaşık 42 sorgu ve 126 SQL yapar. 15 dakikalık maç yaklaşık 630 işlev çağrısıdır. Sağlayıcı açıkken aynı maçın düzenli sorgusu 120'ye iner, buna olay başına bir sorgu ve bir yayın eklenir.

## Ably kurulumu

1. Ably hesabında uygulama aç, yeni bir API anahtarı oluştur. Hazır gelen kök anahtarı kullanma.
2. Anahtara yalnız `publish` ve `subscribe` yetkisi ver. Kanal kısıtı olarak `mac:*` ve `oyuncu:*` yaz.
3. Anahtarı `ABLY_API_KEY` adıyla yalnız sunucunun gizli ortam değişkenlerine gir. `NEXT_PUBLIC_` ile başlayan ad verme.
4. Dağıtımı yenile. Anahtar değişince açık ekranlar en geç 15 dakikada yeni izin alır, o sırada temel mod çalışır.

Biçimi bozuk anahtar oyunu durdurmaz, sunucu kaydına `ABLY_API_KEY biçimi hatalı` yazılır. `Bildirim gönderilemedi · HTTP 401` anahtarın geçersiz olduğunu gösterir.

Kanaldan geçen mesaj yalnız tür, maç kimliği ve sürümdür. Tahta, ad, e-posta ve kullanıcı kimliği geçmez.

## Testlerin kapsamı

- Temel mod gerçek sunucu, gerçek veritabanı ve iki tarayıcıyla denenir: arka plan, ağ kesintisi, yenileme, kayıp yanıt.
- Sağlayıcılı mod gerçek Ably istemci paketi ve gerçek sunucu koduyla denenir, Ably'nin kendisi sahtedir (`tests/e2e-db/sahte-ably.ts`). Yinelenen, geciken ve kaybolan bildirim, başarısız yayın, kopan kanal ve üyelik burada sınanır.
- Gerçek Ably hesabıyla bağlantı, gecikme ve anahtar kısıtı denenmedi.
