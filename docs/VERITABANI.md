# Veritabanı kurulumu

Bağlantılar yalnız `.env.local` ve Vercel gizli ayarlarında durur. Sohbete, koda veya belgeye yazılmaz.

| Anahtar | Rol ve adres | Nerede |
| --- | --- | --- |
| `DATABASE_URL` | `sedef_app`, havuzlu (`-pooler`) | `.env.local`, Vercel |
| `DATABASE_URL_DIRECT` | Neon'un sahip rolü, doğrudan | Yalnız `.env.local` |
| `TEST_DATABASE_URL` | Ayrı bir Neon dalı, sahip rolü, doğrudan | Yalnız `.env.local` |

## İlk kurulum

1. Neon panelinde sahip rolünün parolasını yenile ve test için ayrı bir dal aç.
2. `.env.local` dosyasına `DATABASE_URL_DIRECT` ve `TEST_DATABASE_URL` yaz.
3. `pnpm db:preflight` salt okunurdur. `DATABASE_URL` henüz olmadığı için yalnız o satır hata verir.
4. `pnpm test:db:neon` test dalında kendi geçici veritabanlarını açar, sınar ve siler.
5. `pnpm db:migrate canli` tabloları ve giriş yapamayan `sedef_uygulama` rolünü kurar. Denetim geçmezse hiçbir şey yazmaz.
6. Uygulamanın giriş rolünü Neon SQL Editor'da aç. Panelden açılan rol `neon_superuser` üyesi olur, bu yüzden SQL gerekir.

   ```sql
   CREATE ROLE sedef_app LOGIN PASSWORD '<uzun rastgele parola>' IN ROLE sedef_uygulama;
   ```

   Rol zaten varsa yalnız parolasını ver: `ALTER ROLE sedef_app PASSWORD '<uzun rastgele parola>';`

7. Bu rolün havuzlu adresini `DATABASE_URL` olarak yaz ve `pnpm db:preflight` ile yeniden denetle.

## Şema değiştirme

1. `src/server/db/schema` dosyasını değiştir, `pnpm db:generate --name <konu>` çalıştır ve SQL'i oku.
2. Yeni tablo için aynı migration'a `sedef_uygulama` yetkisini ekle.
3. `pnpm test:db` Docker'da geçici PostgreSQL 18 ile sınar. Docker çalışmıyorsa `node_modules` içindeki gömülü PostgreSQL 17 kullanılır ve uyarı yazılır, yedek testleri o durumda kalır. Uygulanmış SQL dosyası değiştirilmez.
4. Yeni sürümü yayına almadan önce `pnpm db:migrate canli` çalıştır. Kod yeni tabloları bekler, eski şemada profil ve maç açılmaz.
