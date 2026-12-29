import { describe, expect, test } from 'vitest'
import { databaseErrorOf } from '@/server/db/errors'
import { readConnection, readRuntimeConnection, sameTarget, type ConnectionName } from '@/server/env'

const SECRET = 'cok-gizli-parola'
const HOST = 'ep-ornek-123456'
const pooled = `postgresql://rol:${SECRET}@${HOST}-pooler.eu.aws.neon.tech/veri?sslmode=require&channel_binding=require`
const direct = pooled.replace('-pooler', '')
const read = (name: ConnectionName, value?: string) => readConnection(name, { [name]: value })

describe('ortam doğrulaması', () => {
  test('havuzlu ve doğrudan adresleri okur, TLS ile kanal bağlamayı açar', () => {
    const app = read('DATABASE_URL', pooled)
    expect(app).toMatchObject({ user: 'rol', password: SECRET, database: 'veri', port: 5432, ssl: { rejectUnauthorized: true }, enableChannelBinding: true })
    expect(sameTarget(app, read('DATABASE_URL_DIRECT', direct))).toBe(true)
    expect(sameTarget(app, read('TEST_DATABASE_URL', direct.replace(HOST, 'ep-test-654321')))).toBe(false)
  })

  test('sslmode yazılmasa da uzak sunucuda sertifika doğrulanır, yerelde TLS aranmaz', () => {
    expect(read('DATABASE_URL_DIRECT', `postgres://rol:${SECRET}@db.example.com/veri`).ssl).toEqual({ rejectUnauthorized: true })
    expect(read('TEST_DATABASE_URL', `postgres://rol:${SECRET}@127.0.0.1:5433/veri`)).toMatchObject({ ssl: false, port: 5433 })
  })

  test('Vercel Preview canlı veritabanını hiçbir ayarla açmaz', () => {
    const own = pooled.replace(HOST, 'ep-onizleme-111')
    expect(readRuntimeConnection({ VERCEL_ENV: 'production', DATABASE_URL: pooled, PREVIEW_DATABASE_URL: own }).host).toContain(HOST)
    expect(readRuntimeConnection({ VERCEL_ENV: 'preview', DATABASE_URL: pooled, PREVIEW_DATABASE_URL: own }).host).toContain('ep-onizleme-111')
    expect(() => readRuntimeConnection({ VERCEL_ENV: 'preview', DATABASE_URL: pooled })).toThrow('PREVIEW_DATABASE_URL · tanımlı değil')
    expect(() => readRuntimeConnection({ VERCEL_ENV: 'preview', DATABASE_URL: pooled, PREVIEW_DATABASE_URL: pooled })).toThrow('PREVIEW_DATABASE_URL · canlı veritabanını gösteriyor')
  })

  test('kaçışlı kullanıcı ve parola çözülür', () => {
    expect(read('DATABASE_URL', 'postgres://a%40b:p%2Fq%3A@localhost/veri')).toMatchObject({ user: 'a@b', password: 'p/q:' })
  })

  test.each<[string, ConnectionName, string | undefined]>([
    ['eksik', 'DATABASE_URL', undefined],
    ['boş', 'DATABASE_URL', '  '],
    ['bozuk adres', 'DATABASE_URL', `postgresql://rol:${SECRET}@${HOST}:kapi/veri`],
    ['psql komutuyla yapıştırılmış', 'DATABASE_URL', `psql '${pooled}'`],
    ['başka protokol', 'DATABASE_URL', pooled.replace('postgresql', 'https')],
    ['parolasız', 'DATABASE_URL', `postgresql://rol@${HOST}-pooler.eu.aws.neon.tech/veri`],
    ['veritabanısız', 'DATABASE_URL', `postgresql://rol:${SECRET}@${HOST}-pooler.eu.aws.neon.tech/`],
    ['TLS kapalı', 'DATABASE_URL', pooled.replace('sslmode=require', 'sslmode=disable')],
    ['TLS doğrulamasız', 'DATABASE_URL', pooled.replace('sslmode=require', 'sslmode=no-verify')],
    ['çalışma için doğrudan adres', 'DATABASE_URL', direct],
    ['migration için havuzlu adres', 'DATABASE_URL_DIRECT', pooled],
    ['test için havuzlu adres', 'TEST_DATABASE_URL', pooled],
  ])('%s reddedilir ve mesaj yalnız anahtar adını taşır', (_, name, value) => {
    let error: unknown
    try {
      read(name, value)
    } catch (caught) {
      error = caught
    }
    expect(error).toBeInstanceOf(Error)
    const text = JSON.stringify(error, Object.getOwnPropertyNames(error))
    expect(text).toContain(name)
    for (const secret of [SECRET, HOST, 'neon.tech', 'rol:']) expect(text).not.toContain(secret)
  })
})

test('sarılmış veritabanı hatasından yalnız kod ve kısıt adı çıkar', () => {
  const cause = Object.assign(new Error('duplicate key: gizli@ornek.com'), { code: '23505', constraint: 'auth_users_email_unique', detail: 'gizli@ornek.com' })
  expect(databaseErrorOf(new Error('Failed query', { cause }))).toEqual({ code: '23505', constraint: 'auth_users_email_unique' })
  expect(databaseErrorOf(new Error('başka'))).toBeNull()
  expect(databaseErrorOf('metin')).toBeNull()
})
