# Üyelik ve e-posta kurulumu

Giriş yalnız e-postaya gelen altı haneli kodla yapılır. İlk doğru kod hesabı açar, sonrakiler aynı hesaba girer.

## Yerelde deneme

`pnpm dev:yerel` Docker'da geçici bir PostgreSQL açar, şemayı kurar ve uygulamayı başlatır. Anahtar gerekmez. Kodlar `/onizleme/posta` sayfasına düşer. Komut kapanınca veritabanı silinir.

`pnpm dev` ise `.env.local` içindeki veritabanını kullanır. `GMAIL_USER` ve `GMAIL_APP_PASSWORD` boşsa kodlar yine `/onizleme/posta` sayfasındadır.

## Gerçek e-posta

Kodlar bir Gmail hesabından, `smtp.gmail.com:465` üzerinden TLS ile gider. Alan adı gerekmez.

1. Yalnız bu iş için kişisel bir Gmail hesabı aç. Adresi, giriş kodu alan herkes görür. Google iş, okul ve kuruluş hesaplarında uygulama şifresi oluşturtmaz.
2. Hesapta 2 adımlı doğrulamayı aç.
3. `https://myaccount.google.com/apppasswords` sayfasında bir uygulama şifresi oluştur. Şifreyi sohbete veya depoya yazma.
4. `.env.local` dosyasına ve yayında Vercel ortam ayarlarına şu değerleri gir.

| Anahtar | Değer |
| --- | --- |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` çıktısı. Her ortamda ayrı olsun. Değişirse oturumlar ve bekleyen kodlar geçersizleşir |
| `BETTER_AUTH_URL` | Sitenin kök adresi, örneğin `https://ornek.com`. İstekler yalnız bu kökten kabul edilir. Yerelde `http://localhost:3000` |
| `GMAIL_USER` | Gönderen hesabın tam adresi |
| `GMAIL_APP_PASSWORD` | 16 harfli uygulama şifresi, boşlukları kalabilir. Hesap parolası kabul edilmez |

İki Gmail alanı birlikte dolu veya birlikte boş olmalı. Üretimde boşsa giriş kapalıdır. Kod loga yazılmaz, sahte kod kabul edilmez.

Google kişisel hesapta günde 500 e-postaya izin verir. Sınır aşılırsa o gün yeni giriş yapılamaz, açık oturumlar etkilenmez. Oyuncu sayısı buna yaklaşırsa alan adı doğrulanmış bir e-posta servisine geç, yalnız `src/server/mail/mailer.ts` değişir.

Gönderim başarısızsa sunucu kaydında yalnız kod görünür.

| Kod | Anlamı |
| --- | --- |
| 534, 535 | Uygulama şifresi yanlış veya iptal edilmiş. Hesap parolası değişince Google eski uygulama şifrelerini iptal eder |
| 550 | Çoğunlukla günlük sınır, bazen alıcı adresi |
| 421, `ETIMEDOUT`, `ECONNECTION`, `EDNS` | Geçici sorun veya kapalı ağ. Bir kez kendiliğinden yeniden denenir |

## Sınırlar

| Kural | Değer | Yer |
| --- | --- | --- |
| Kod | 6 hane, 5 dakika, 3 yanlış deneme | `src/login-policy.ts` |
| Yeni kod | Adres başına 60 saniyede 1, saatte 6 | `src/server/account/api.ts` |
| Kod isteği | IP başına saatte 20 | aynı |
| Giriş denemesi | IP başına 10 dakikada 30 | aynı |
| Profil kaydı | Üye başına 10 dakikada 20 | aynı |
| Maç komutu | Üye başına dakikada 120 | `src/server/match/api.ts` |
| Rövanş isteği | Üye başına dakikada 90 | aynı |
| Bildirim izni | Üye başına dakikada 30 | `src/server/live/api.ts` |
| Arama, yenileme ve iptal | Üye başına dakikada 60 | `src/server/lobby/api.ts` |
| Oda açma | Üye başına 10 dakikada 10 | aynı |
| Davet kodu denemesi | 10 dakikada üye başına 10, IP başına 40 | aynı |

Sayaçlar veritabanındadır, bütün sunucu örnekleri paylaşır. Adres ve IP yalnız gizli anahtarla özetlenmiş hâlde saklanır.

## Takma adın benzersizliği

Görünen ad oyuncunun yazdığı gibi kalır. Yalnız kenar ve art arda boşluklar düzeltilir. Benzersizlik `nameKey` (`src/profile-name.ts`) ile denetlenir:

- NFKD ayrıştırma, aksanların atılması ve küçük harf: `Işıl`, `isil` ve `ISIL` aynı addır.
- Boşluk, `_` ve `-` sayılmaz: `Ali Can` ve `ali_can` aynı addır.
- Latin ve Kiril benzerleri, ayrıca `i l 1 ı`, `o 0`, `з 3` birleşir: `Аnna` (Kiril А) ile `Anna` aynı addır.

Kural değişirse kayıtlı `profiles.name_key` değerleri de aynı migration'da yenilenmelidir.
