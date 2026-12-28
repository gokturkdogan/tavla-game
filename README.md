# Sedef · 3D tavla

Claude Code için başlangıç reposu. **Oyun geliştirmesi FAZ 02'de başlar.** Bu pakette proje kuralları, 16 uygulanabilir faz promptu ve bağımlılık gerektirmeyen kurulum testleri var.

## İlk kullanacağın komut

1. ZIP'in içeriğini boş Git reponun köküne aç. `CLAUDE.md` ve `package.json` doğrudan kökte, `.claude/` onların yanında olmalı. macOS Finder'da gizli dosyaları görmek için ⌘ + Shift + . kullanabilirsin. Boş repodaki `.git/` klasörünü koru.
2. Repo kökünü Claude Code'da yeni oturum olarak aç. İlk kurulum denetimi için **`/tavla-faz 01`** yaz. Bu aşamada Node.js 22+ yeterli. Oturumda tüm fazları ekleme.
3. Sonucu incele. Uygulama iskeleti için yeni oturumda `/tavla-faz 02` yaz. Bir seferde bir numara ilerle. İlk çalışır iki kişilik yerel el 06'da, çevrimiçi ekran 13'te, yayın 16'da.
4. Uzun süren işin ortasında `/tavla-devir` ile durumu kaydet. Yeni oturumda yarım kalan aynı fazı çağır. Tamamlanmış fazın kabulünü kontrol etmek için örneğin `/tavla-kontrol 06` yaz.

Komut görünmüyorsa klasörü ve proje güvenini kontrol et. Claude Code'u kökten yeniden aç. Gerekirse şu kısa talimatı kullan. Sayıyı istediğin faza göre değiştir.

> CLAUDE.md kurallarına uy. docs/STATE.md dosyasını oku ve node scripts/faz.mjs 01 çalıştır. Sadece çıkan fazı uygula, doğrula, durumu güncelle ve dur.

## Faz dizini

| Komut | Çıktı |
| --- | --- |
| [01](docs/phases/01.md) | Repo, ayarlar ve Claude Code doğrulaması |
| [02](docs/phases/02.md) | Next.js, TypeScript, pnpm ve test altyapısı |
| [03](docs/phases/03.md) | Logo, favicon, tasarım, TR/RU ve 16 avatar |
| [04](docs/phases/04.md) | Saf kurallar ve test pozisyonları |
| [05](docs/phases/05.md) | Çapraz Three.js kamera, tahta, malzeme ve ışık |
| [06](docs/phases/06.md) | Telefonda oynanabilir yerel el, dokunma ve zar |
| [07](docs/phases/07.md) | Özgün sesler ve sahne geçişleri |
| [08](docs/phases/08.md) | Mevcut Neon, Drizzle ve şema |
| [09](docs/phases/09.md) | Şifresiz e-posta üyeliği, takma ad ve avatar |
| [10](docs/phases/10.md) | Sunucu kontrollü zar, hamle ve süre |
| [11](docs/phases/11.md) | Hızlı eşleşme, davet ve rövanş |
| [12](docs/phases/12.md) | Eşitleme ve bağlantı kurtarma |
| [13](docs/phases/13.md) | İki cihazda tam maç ve sonuç ekranı |
| [14](docs/phases/14.md) | PWA kurulumu, önbellek ve telefon uyumu |
| [15](docs/phases/15.md) | Görsel kalite, performans ve uçtan uca test |
| [16](docs/phases/16.md) | Vercel Preview ve üretim geçişi |

## Bağlam ve token kullanımı

- Kısa `CLAUDE.md` yüklenir. Fazların, kararların ve README'nin tamamı otomatik içe aktarılmaz. İlerleme için [STATE](docs/STATE.md), ürün varsayımları için [DECISIONS](docs/DECISIONS.md) kullanılır.
- Altı `paths` kuralı ilgili dosyalarla çalışırken devreye girer. Üç manuel skill çağrılana kadar görev metnini bağlama eklemez. Aynı talimatları her oturumda yeniden yapıştırman gerekmez.
- Proje ayarları otomatik belleği ve hazır Git bağlamını bu repoda kapatır. Bu nedenle kısa Git durumu gerektiğinde alınır. Başarılı uzun kabuk çıktılarında desteklenen sürümler için 6.000 karakter sınırı seçildi. Ayar eski sürümde tanınmıyorsa 01'de uyarlanır. Hatalarda yalnız ilgili satırları incele.
- Bu repoda claude.ai bağlayıcıları, ilgisiz skill'ler ve kullanılmayan araçlar kapalıdır. Bir bağlayıcı gerekirse `.claude/settings.json` içindeki `disableClaudeAiConnectors` alanını kaldır. Bağlam 200.000 token'a yaklaşınca otomatik özetlenir.
- `/tavla-faz` durum, kısa Git özeti ve faz metnini tek adımda getirir. Ekran görüntülerini `gorsel-kontrol` ajanı ayrı bağlamda inceler. Faz sonunda commit önerilir, onayın olmadan atılmaz.
- Bağlam büyüdüğünde görevi devret ve yeni oturum aç. Gerçek kullanımı Claude Code'da `/context` ve `/usage` ile izle. Karakter sayısı token sayısı değildir. Model ve global kullanıcı ayarları değiştirilmez.

## Neon ve diğer servisler

01–07 için hiçbir bağlantı bilgisi gerekmez. Paylaşılmış eski parolayı [Neon'da yenile](https://neon.com/docs/security/security-overview). Yeni değerleri sohbete veya takip edilen dosyalara yazma. 08'de `.env.example` dosyasının yerel kopyasını `.env.local` olarak oluştur. Vercel'de ilgili ortamların gizli değişkenlerini ayrıca tanımla.

| Değişken | Kullanım |
| --- | --- |
| `DATABASE_URL` | Neon Connect ekranındaki havuzlu çalışma URI'si |
| `DATABASE_URL_DIRECT` | Havuz kapalıyken alınan doğrudan URI, yalnız migration işinde |
| `TEST_DATABASE_URL` | Teste ayrılmış bağımsız veritabanı |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | 09'da güvenli oturum sırrı ve uygulama adresi |
| `RESEND_API_KEY`, `EMAIL_FROM` | 09'da gerçek kod gönderimi için doğrulanmış gönderici |
| `ABLY_API_KEY` | 12'de isteğe bağlı bildirim sağlayıcısı. Boşsa HTTP ile sürüm sorgulanır. |

DB alanlarına yalnız bağlantı URI'si girilir. `psql` komutunu ve etrafındaki kabuk tırnaklarını ekleme. Bu paketi açmak veya repo testlerini çalıştırmak dış servise bağlanmaz.

## Yerel kontroller

Kök dizinde, paket kurmadan çalıştırabilirsin.

```sh
node scripts/repo-check.mjs
node --test scripts/repo.test.mjs
node scripts/faz.mjs --list
node scripts/faz.mjs 01
```

Bu denetimler depo düzenini ve faz seçimini sınar. Çalışan oyunun, gerçek cihazların veya Claude Code arayüzündeki komut kaydının testi sonraki adımlardadır.
