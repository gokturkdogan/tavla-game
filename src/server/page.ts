import 'server-only'
import { databaseErrorOf } from './db/errors'
import { EnvError } from './env'

/**
 * Sayfanın veri okuması. Next, sayfada yakalanmayan hatayı bütün ayrıntısıyla loga yazar,
 * Drizzle hatası ise sorgunun değerlerini, yani oturum belirtecini taşır. Dışarı yalnız hatanın kodu çıkar.
 */
export async function read<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error) {
    const reason = error instanceof EnvError ? error.message : databaseErrorOf(error)?.code ?? (error instanceof Error ? error.name : 'bilinmiyor')
    throw new Error(`Sayfa okunamadı · ${reason}`)
  }
}
