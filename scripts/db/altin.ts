// Kayıtlı bir oyuncuya altın ekler. E-posta, kimlik ve bağlantı bilgisi çıktıda yer almaz.
// pnpm -s db:altin <e-posta> <miktar>                    Yalnız okur, bakiyeyi ve yazma komutunu gösterir.
// pnpm -s db:altin <e-posta> <miktar> --yaz <bakiye>     Bakiye gösterilenle aynıysa ekler. Yineleme ikinci kez eklemez.
import { readConnection } from '../../src/server/env.ts'
import { AdminError, describe, withClient } from './admin.ts'

const [email = '', amountText, flag, expectedText, ...extra] = process.argv.slice(2)
const amount = Number(amountText)
const write = flag === '--yaz'
const expected = Number(expectedText)
const whole = (value: number) => Number.isSafeInteger(value) && value >= 0
if (!email.includes('@') || !whole(amount) || amount === 0 || amount > 1_000_000 || extra.length > 0 || (flag && !(write && expectedText && whole(expected)))) {
  console.error('Kullanım · pnpm -s db:altin <e-posta> <miktar, en çok 1000000> [--yaz <gösterilen bakiye>]')
  process.exit(2)
}

type Account = { id: string; name: string | null; verified: boolean; gold: number | null }

try {
  await withClient(readConnection('DATABASE_URL'), async client => {
    await client.query(write ? 'begin' : 'begin read only')
    try {
      const { rows } = await client.query<Account>(`
        select u.id, p.display_name as name, u.email_verified as verified, w.gold
        from auth_users u left join profiles p on p.user_id = u.id left join wallets w on w.user_id = u.id
        where lower(u.email) = lower($1)`, [email])
      const [account] = rows
      if (rows.length !== 1 || !account) throw new AdminError('Bu adresle tek hesap bulunamadı, yazılmadı')
      const gold = account.gold ?? 0
      if (!write) {
        console.log(`Oyuncu ${account.name ?? '(adsız)'} · ${account.verified ? 'onaylı' : 'onaysız'} · bakiye ${gold} · sonrası ${gold + amount}`)
        console.log(`Yazmak için aynı komuta ekle: --yaz ${gold}`)
        await client.query('rollback')
        return
      }
      // Bakiye beklenenden farklıysa satır dönmez veya toplam tutmaz, işlem geri alınır.
      const done = await client.query<{ gold: number }>(`
        insert into wallets (user_id, gold) values ($1, $2)
        on conflict (user_id) do update set gold = wallets.gold + excluded.gold, updated_at = now() where wallets.gold = $3
        returning gold`, [account.id, amount, expected])
      if (done.rows[0]?.gold !== expected + amount) throw new AdminError('Bakiye değişmiş, yazılmadı')
      await client.query('commit')
      console.log(`Yazıldı · ${account.name ?? '(adsız)'} · önce ${expected} · sonra ${expected + amount}`)
    } catch (error) {
      await client.query('rollback').catch(() => {})
      throw error
    }
  })
} catch (error) {
  console.error('HATA · ' + describe(error))
  process.exitCode = 1
}
