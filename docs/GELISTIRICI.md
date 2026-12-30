# Tavla · Geliştirici rehberi

Projeyi tanımak isteyen için [README](../README.md). Bu belge kurulum, komutlar ve faz akışı içindir.

Türkçe ve Rusça, mobil öncelikli tavla PWA'sı. Claude Code ile 16 fazda geliştirilir. Güncel ilerleme [STATE](STATE.md) kaydındadır.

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
| [01](phases/01.md) | Repo, ayarlar ve Claude Code doğrulaması |
| [02](phases/02.md) | Next.js, TypeScript, pnpm ve test altyapısı |
| [03](phases/03.md) | Logo, favicon, tasarım, TR/RU ve 16 avatar |
| [04](phases/04.md) | Saf kurallar ve test pozisyonları |
| [05](phases/05.md) | Çapraz Three.js kamera, tahta, malzeme ve ışık |
| [06](phases/06.md) | Telefonda oynanabilir yerel el, dokunma ve zar |
| [07](phases/07.md) | Özgün sesler ve sahne geçişleri |
| [08](phases/08.md) | Mevcut Neon, Drizzle ve şema |
| [09](phases/09.md) | Şifresiz e-posta üyeliği, takma ad ve avatar |
| [10](phases/10.md) | Sunucu kontrollü zar, hamle ve süre |
| [11](phases/11.md) | Hızlı eşleşme, davet ve rövanş |
| [12](phases/12.md) | Eşitleme ve bağlantı kurtarma |
| [13](phases/13.md) | İki cihazda tam maç ve sonuç ekranı |
| [14](phases/14.md) | PWA kurulumu, önbellek ve telefon uyumu |
| [15](phases/15.md) | Görsel kalite, performans ve uçtan uca test |
| [16](phases/16.md) | Tavla adı ve harfsiz logo, üretim doğrulaması, tanıtım README'si |

## Bağlam ve token kullanımı

- Kısa `CLAUDE.md` yüklenir. Fazların, kararların ve README'nin tamamı otomatik içe aktarılmaz. İlerleme için [STATE](STATE.md), ürün varsayımları için [DECISIONS](DECISIONS.md) kullanılır.
- Altı `paths` kuralı ilgili dosyalarla çalışırken devreye girer. Skill'lerin yalnız tek satırlık açıklaması yüklenir, metni kullanılınca gelir.

| Skill | Ne zaman |
| --- | --- |
| `tavla-gelistir` | Faz dışı özellik, değişiklik, hata. Düz cümleyle istemen yeterli |
| `tavla-urun` | Dükkâna ürün, masaya ikram, yeni söz veya ifade |
| `tavla-ekran` | Ekranı veya animasyonu gerçek tarayıcıda görme ve ölçme |
| `tavla-canli` | Canlı migration, altın verme, veri silme, yayın denetimi. Yalnız sen isteyince |
| `/tavla-faz NN` · `/tavla-kontrol NN` · `/tavla-devir` | Faz uygulama, fazı denetleme, oturum devri. Yalnız elle çağrılır |

- Büyük dosyayı okumak yerine `node scripts/harita.mjs <yol>` satır aralıklarını, `-s <sembol>` yalnız o kodu verir. `node scripts/konu.mjs <konu>` [YOLLAR](YOLLAR.md) ve [DECISIONS](DECISIONS.md) içinden yalnız o konuyu getirir.
- Yeni bir konu eklenince YOLLAR'a kısa bölüm aç. `repo:check` olmayan yolu ve kararı, uzayan STATE'i ve skill'i bildirir.
- Proje ayarları otomatik belleği, hazır Git bağlamını, claude.ai bağlayıcılarını, Artifact sayfalarını ve kullanılmayan araçlarla skill'leri bu repoda kapatır. Artifact gerekirse `.claude/settings.json` içinde `enableArtifact` alanını, bağlayıcı gerekirse `disableClaudeAiConnectors` alanını kaldır. Başarılı kabuk çıktısı 6.000 karakterle sınırlıdır, bağlam 200.000 token'a yaklaşınca otomatik özetlenir.
- 30 Aralık 2026 ölçümü (`/context`, yeni oturum): 25,9K token'dan 11,6K'ya indi. Ayar değiştirince aynı komutla yeniden ölç.
- Tasarım kararını Claude görüntüye kendisi bakarak verir. Boyut ve dil taramasını `gorsel-kontrol` ajanı ayrı bağlamda yapar. Commit önerilir, onayın olmadan atılmaz.
- Bağlam büyüdüğünde görevi devret ve yeni oturum aç. Gerçek kullanımı Claude Code'da `/context` ve `/usage` ile izle. Karakter sayısı token sayısı değildir. Model ve global kullanıcı ayarları değiştirilmez.

## Neon ve diğer servisler

01–07 için hiçbir bağlantı bilgisi gerekmez. Paylaşılmış eski parolayı [Neon'da yenile](https://neon.com/docs/security/security-overview). Yeni değerleri sohbete veya takip edilen dosyalara yazma. 08'de `.env.example` dosyasının yerel kopyasını `.env.local` olarak oluştur. Vercel'de ilgili ortamların gizli değişkenlerini ayrıca tanımla.

| Değişken | Kullanım |
| --- | --- |
| `DATABASE_URL` | Neon Connect ekranındaki havuzlu çalışma URI'si |
| `PREVIEW_DATABASE_URL` | Yalnız Vercel Preview. Ayrı Neon dalının havuzlu URI'si |
| `DATABASE_URL_DIRECT` | Havuz kapalıyken alınan doğrudan URI, yalnız migration işinde |
| `TEST_DATABASE_URL` | Teste ayrılmış bağımsız veritabanı |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | 09'da güvenli oturum sırrı ve uygulama adresi |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | 09'da kodları gönderen Gmail hesabı ve uygulama şifresi |
| `ABLY_API_KEY` | 12'de isteğe bağlı bildirim sağlayıcısı. Boşsa HTTP ile sürüm sorgulanır. Kurulum `docs/CANLI.md` |
| `VAPID_PRIVATE_KEY` | İsteğe bağlı telefon bildirimi. Boşsa kapalıdır. Kurulum `docs/PWA.md` |

DB alanlarına yalnız bağlantı URI'si girilir. `psql` komutunu ve etrafındaki kabuk tırnaklarını ekleme. Bu paketi açmak veya repo testlerini çalıştırmak dış servise bağlanmaz.

## Yerel komutlar

pnpm 10 kurulu olsun. İlk kurulumda pnpm, projeye özel Node 26 LTS sürümünü kendisi indirir. Makinedeki varsayılan Node değişmez. Sır veya hesap gerekmez.

```sh
pnpm install
pnpm exec playwright install chromium webkit   # yalnız ilk E2E öncesi
pnpm dev                                       # http://localhost:3000
```

| Komut | İş |
| --- | --- |
| `pnpm check` | Repo denetimi, betik testleri, lint, tür ve birim testleri, hepsi aynı anda |
| `pnpm check:degisen` | İş sırasında: tür, değişen dosyalarda lint, değişikliğin ulaştığı birim testleri |
| `pnpm test:db` · `pnpm test:e2e:db` · `pnpm dev:yerel` | Geçici PostgreSQL ile testler ve anahtarsız deneme. Docker yoksa [gömülü sürüm](VERITABANI.md) |
| `pnpm harita` · `pnpm konu` | Kod haritası, konunun yolları ve kararları |
| `pnpm db:altin <e-posta> <miktar>` | Oyuncuya altın. İlk koşu yalnız okur, yazma komutunu kendisi gösterir |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` | Tek tek kalite kontrolleri |
| `pnpm build` · `pnpm start` | Üretim derlemesi ve yerelde sunma |
| `pnpm test:e2e` | Üretim derlemesiyle mobil Chromium ve WebKit. Tek tarayıcı için `--project=mobil-chromium` |
| `pnpm olcum` | Aktarım, kare süresi ve gecikme sayıları. Docker ister, iki dakika sürer. [Kalite kaydı](QA.md) |
| `pnpm test:repo` · `pnpm repo:check` | Betik ve marka varlığı testleri, depo düzeni |
| `pnpm tanitim` | README'deki altı oyun kaydını üretim derlemesinden çeker. Docker ister, iki dakika sürer. `CI=1` derlemeyi atlar |
| `pnpm marka:vitrin` | README'nin afiş, tahta, pul, zar ve ikram görsellerini kare kare çeker. Tek parça için adını ekle: `afis`, `tahta`, `pul`, `zar`, `ikram` |
| `pnpm marka` | Simge, amblem, avatar ve README'nin logo, hamle yolu ve imza çizimlerini ana çizimden yeniden üretir. [Kaynak ve lisanslar](VARLIKLAR.md) |
| `pnpm shots` | Ekranları boyut ve dile göre tek karede toplar. Örnek: `pnpm shots --yol /onizleme/marka --boyut 390x844 --dil ru --ad marka --tam`. İki oyuncunun aynı andaki ekranı için `--cift`, yollar dillerle sırayla eşlenir. Dokunma, yazma, sürükleme, kare kare animasyon ve taşma denetimi: `--adim`, `--anlar`, `--denetle`, örnekleri `scripts/ekran.mjs` başında |
| `pnpm phase 03` | Tek fazın metni |

Telefona kurulum, çevrimdışı ekran, sürüm yenileme ve gerçek telefonda bakılacaklar [PWA](PWA.md) belgesindedir.

Kalite komutları `scripts/ozet.mjs` üzerinden çalışır. Başarıda kısa özet, hatada ilk anlamlı bölüm görünür. Tüm çıktı `.artifacts/log/` altında, E2E raporu `.artifacts/playwright-report/` altındadır.

`node scripts/repo-check.mjs` ve `node scripts/faz.mjs 01` paket kurmadan da çalışır.
