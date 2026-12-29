import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { contentPolicy, liveSources } from '@/security'

const rule = (policy: string, name: string) => policy.split('; ').find(part => part.startsWith(name + ' '))?.split(' ').slice(1)

describe('içerik güvenlik kuralı', () => {
  test('yayında satır içi izin, joker adres ve eval yoktur', () => {
    for (const live of [false, true]) {
      const policy = contentPolicy({ scripts: ['nonce-abc', 'strict-dynamic'], live })
      expect(policy).not.toMatch(/unsafe|\*|(?:https?|wss?|data|blob):(?!\/\/)/)
      expect(rule(policy, 'default-src')).toEqual(["'none'"])
      expect(rule(policy, 'script-src')).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"])
      expect(rule(policy, 'connect-src')).toEqual(["'self'", ...(live ? liveSources : [])])
    }
  })

  test('Ably adresleri kurulu paketinkilerle aynıdır', () => {
    const source = readFileSync('node_modules/ably/build/ably-node.js', 'utf8')
    const hosts = [...new Set([...source.matchAll(/"((?:https|wss):\/\/)?([a-z.-]+\.ably-realtime\.com)(?:\/[a-z.-]+)?"/g)].map(match => match[2]))]
    expect(source).toContain('.realtime.ably.net')
    const ours = [...new Set(liveSources.map(source => new URL(source).host))]
    expect(ours.filter(host => host !== 'main.realtime.ably.net').sort()).toEqual(hosts.sort())
  })
})
