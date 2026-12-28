import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Step } from '@/game'
import type { MatchView } from '@/play/match-view'
import { call, newId, unanswered, type Failure } from '../api'
import { createTabStore } from '../tab-store'

export type Intent = { type: 'roll' | 'checkTimeout' } | { type: 'submitTurn'; steps: readonly Step[] }
type Command = Intent & { commandId: string; expectedRevision: number }
type Answer = { match: MatchView | undefined; failure: Failure | null; type: Intent['type']; expectedRevision: number }

/** Bağlantı kopuk sayılmadan önceki denemeler. */
const ATTEMPTS = 3
const TIMEOUT_MS = 8_000
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** Yanıtı gelmemiş komut. Sayfa yenilense de sekmede durur ve aynı kimlikle sorulur. */
const outbox = createTabStore('sedef-komut')

function savedFor(matchId: string): Command | null {
  try {
    const { id, command } = JSON.parse(outbox.read() ?? 'null') as { id: string; command: Command }
    return id === matchId ? command : null
  } catch {
    return null
  }
}

/**
 * Tek komutu sonuna kadar izler. Yanıt gelmezse komut düşürülmez: aynı kimlikle yeniden gönderilir, sunucu uygulanmış
 * komutu ikinci kez uygulamaz. Akıbeti belli olana kadar yeni komut başlamaz.
 */
export function useCommand(matchId: string, onAnswer: (answer: Answer) => void) {
  const [pending, setPending] = useState<Command | null>(null)
  const current = useRef<Command | null>(null)
  const delivering = useRef(false)

  async function deliver() {
    const command = current.current
    if (!command || delivering.current) return
    delivering.current = true
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const { data, failure } = await call<{ match: MatchView }>('POST', `/api/matches/${matchId}/commands`, command, TIMEOUT_MS)
      if (failure?.key !== 'baglanti' && !(unanswered(failure) && attempt < ATTEMPTS)) {
        current.current = null
        outbox.write(null)
        setPending(null)
        onAnswer({ match: data.match, failure, type: command.type, expectedRevision: command.expectedRevision })
        break
      }
      if (attempt < ATTEMPTS) await pause(attempt * 700)
    }
    delivering.current = false
  }

  function send(intent: Intent, expectedRevision: number) {
    if (current.current) return
    const command = { ...intent, commandId: newId(), expectedRevision }
    current.current = command
    outbox.write(JSON.stringify({ id: matchId, command }))
    setPending(command)
    void deliver()
  }

  const restore = useEffectEvent(() => {
    const saved = savedFor(matchId)
    if (!saved || current.current) return
    current.current = saved
    setPending(saved)
    void deliver()
  })
  useEffect(() => restore(), [])

  return { pending: pending?.type ?? null, send, /** Bağlantı geri geldi, bekleyen komutun akıbeti sorulur. */ retry: () => void deliver() }
}
