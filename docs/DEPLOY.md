# Yayın

Vercel her push'ta yayınlar: `main` dalı Production, diğer dallar Preview. Migration hiçbir derlemede çalışmaz, elle ve onayla uygulanır.

## Ortam matrisi

| Anahtar | Yerel `.env.local` | Preview | Production |
| --- | --- | --- | --- |
| `DATABASE_URL` | `sedef_app`, havuzlu | Girilmez, girilse de okunmaz | `sedef_app`, havuzlu |
| `PREVIEW_DATABASE_URL` | Gerekmez | Ayrı Neon dalı, havuzlu | Girilmez |
| `DATABASE_URL_DIRECT` | Yalnız migration için | **Girilmez** | **Girilmez** |
| `TEST_DATABASE_URL` | Yalnız `pnpm test:db:neon` için | Girilmez | Girilmez |
| `BETTER_AUTH_SECRET` | Kendi değeri | Kendi değeri | Kendi değeri |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Preview'ın sabit dal adresi | Sitenin tam HTTPS kökü |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | İsteğe bağlı | İkisi birlikte | İkisi birlikte |
| `ABLY_API_KEY` | İsteğe bağlı | İsteğe bağlı, ayrı anahtar | İsteğe bağlı |
| `VAPID_PRIVATE_KEY` | İsteğe bağlı | İsteğe bağlı, ayrı anahtar | İsteğe bağlı |

- Preview'da `PREVIEW_DATABASE_URL` yoksa veya canlı veritabanını gösteriyorsa uygulama bağlantı kurmaz. Canlı veriye yanlışlıkla yazılamaz. Bu koruma Vercel'in `VERCEL_ENV` değerine dayanır, projede "Automatically expose System Environment Variables" açık kalsın.
- `BETTER_AUTH_URL` ile tarayıcıdaki adres aynı değilse giriş ve her yazma reddedilir. Joker adres yoktur.
- `ABLY_API_KEY` yoksa oyun sorguyla çalışır ([CANLI.md](CANLI.md)).
- `VAPID_PRIVATE_KEY` yoksa oyun kapalıyken bildirim gitmez ve izin düğmesi görünmez. Üretme komutu [PWA.md](PWA.md) içinde.
- Değişken değişince yeni bir yayın gerekir. Eski yayın eski değerleri taşır.

## Proje ayarları

| Ayar | Değer | Kaynak |
| --- | --- | --- |
| Kök, çerçeve ve derleme | Repo kökü, Next.js, `pnpm build` | Vercel kendisi algılar |
| Node.js | 26.x | `package.json` · `engines` |
| pnpm | 10.34.10, kilit dosyasıyla | `package.json` · `packageManager` |
| Fonksiyon bölgesi | `fra1` (Frankfurt) | `vercel.json`. Neon `eu-central-1` bölgesinde. Ayar olmazsa Vercel Washington'ı kullanır |

## Yayından önce

```bash
pnpm check          # repo düzeni, lint, tür ve birim testleri
pnpm test:db        # Docker'da geçici PostgreSQL 18, yayından önce gömülü sürümle yetinme
pnpm test:e2e       # üretim derlemesi
pnpm test:e2e:db    # iki oturumla tam maçlar
pnpm db:preflight   # canlı veritabanı, salt okunur: şema, yetki, bölge
```

## Migration

1. `pnpm db:generate --name <konu>` ile üret, SQL'i oku. Yalnız geriye uyumlu değişiklik yaz: önce ekle, eski kod kalkınca ayrı bir yayında kaldır.
2. Önce Preview dalında dene. Neon'da canlı daldan yeni bir dal aç, bu aynı zamanda geri dönüş noktasıdır.
3. `pnpm db:preflight` bekleyen sayısını göstersin. Onaydan sonra bir kez `pnpm db:migrate canli`.
4. Preflight `0 bekliyor` deyince kodu `main` dalına gönder. Sıra hep önce veritabanı, sonra koddur.

## Yayından sonra

Yalnız kendi iki hesabınla, iki cihazda dene. Oyuncu verisine dokunma.

1. Siteyi aç. Sekmede yeni simge ve "Tavla" görünsün.
2. İki cihazda e-posta koduyla gir. Kod bir dakikada gelmezse [HESAP.md](HESAP.md) tablosuna bak.
3. Davet bağlantısıyla bir maç, hızlı eşleşmeyle bir maç aç.
4. Zar at, oyna, uçak moduna alıp geri dön, teslim ol. Sonuç iki ekranda aynı olsun.
5. Ana ekrana ekle ve [PWA.md](PWA.md) listesini izle.
6. Bir Preview adresi aç. `PREVIEW_DATABASE_URL` yokken sayfa açılır ama kod gönderilmez, logda yalnız anahtarın adı yazar.

## Geri alma

1. Vercel'de proje sayfası, Production Deployment kartı, **Instant Rollback**. Ücretsiz planda yalnız bir önceki yayına dönülür.
2. Geri dönülen yayın eski ortam değişkenlerini kullanır ve `main` dalına yeni push'lar artık kendiliğinden yayına girmez. Düzeltme hazır olunca karttaki **Manage** ile yeni yayını öne al.
3. Veritabanını geri alma. Şema geriye uyumlu olduğu için eski kod çalışır. Hatalı şemayı yeni bir migration ile düzelt.
4. Veri bozulduysa Neon'un dal noktasından yeni bir dal aç, içeriği orada doğrula, sonra adresi değiştir. Canlı dalın üstüne dönme. Aynı yol yerelde `tests/db/yedek.db.ts` ile sınanır.
5. Service worker her yayında yeni sürüm alır. Açık ekran maçın ortasında kendiliğinden yenilenmez, oyuncuya yenileme düğmesi çıkar. Geri alma da yeni sürüm sayılır.

## Sır yenileme

| Sır | Adım | Etki |
| --- | --- | --- |
| Neon `neondb_owner` | Neon panelinde parolayı yenile, yalnız `.env.local` içindeki `DATABASE_URL_DIRECT` değişir | Site etkilenmez |
| Neon `sedef_app` | SQL Editor'da `ALTER ROLE sedef_app PASSWORD '<yeni>'`, hemen Vercel'de `DATABASE_URL` ve yeni yayın | Yayın bitene kadar bağlantı hatası |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32`, Vercel, yeni yayın | Herkes yeniden girer, açık davet kodları düşer |
| Gmail uygulama şifresi | Google hesabında yenisini aç, Vercel, yeni yayın, eskisini sil | Arada kod gitmeyebilir |
| `ABLY_API_KEY` | Panelde yenisini aç, Vercel, yeni yayın, eskisini sil | Oyun sorguyla sürer |
| `VAPID_PRIVATE_KEY` | Yenisini üret, Vercel, yeni yayın | Telefon, oyuncu lobiyi veya Arkadaşlarım bölümünü bir kez açana kadar bildirim almaz |

## İzleme

| Ne | Nerede | Ne zaman bakmalı |
| --- | --- | --- |
| İstek sayısı | Vercel, Usage | Sorgulu modda bekleyen ekran 20 saniyede 10, sırası gelen 4–5 istek yapar. On dakikalık bir maç yaklaşık 450 istektir. Kota dolmaya yaklaşırsa `ABLY_API_KEY` ekle |
| Hatalar ve süre | Vercel, Logs ve Observability | 5xx oranı artarsa veya yanıt 3 saniyeyi geçerse |
| Bağlantılar | Neon, Monitoring | Havuz sınırına yaklaşırsa. Her fonksiyon örneği en çok 5 bağlantı açar |
| E-posta | Vercel, Logs içinde 534, 535, 550 | Gmail günde 500 iletiye izin verir |

Ücretsiz planların sınırı değişebilir, güncel kotayı panelden oku. Ücretli plan yalnız elle açılır.
