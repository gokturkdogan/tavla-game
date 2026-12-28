import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Step } from '@/game'
import { livePolicy } from '@/live/policy'
import type { MatchView } from '@/play/match-view'
import { call, newId, unanswered, type Failure } from '../api'
import { createTabStore } from '../tab-store'

export type Intent = { type: 'roll' | 'checkTimeout' | 'resign' } | { type: 'submitTurn'; steps: readonly Step[] }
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
  const [slow, setSlow] = useState(false)
  const current = useRef<Command | null>(null)
  const delivering = useRef(false)

  function hold(command: Command | null) {
    current.current = command
    outbox.write(command && JSON.stringify({ id: matchId, command }))
    setPending(command)
  }

  async function deliver() {
    if (!current.current || delivering.current) return
    delivering.current = true
    const late = setTimeout(() => setSlow(true), livePolicy.slowMs)
    for (let attempt = 1; current.current && attempt <= ATTEMPTS; attempt++) {
      const command: Command = current.current
      const { data, failure } = await call<{ match: MatchView }>('POST', `/api/matches/${matchId}/commands`, command, TIMEOUT_MS)
      if (failure?.key !== 'baglanti' && !(unanswered(failure) && attempt < ATTEMPTS)) {
        // Teslim tahtaya değil maça ilişkindir. Onay sırasında rakip oynadıysa yeni sürümle yeniden sorulur.
        if (command.type === 'resign' && failure?.key === 'macDegisti' && data.match && !data.match.ending) {
          hold({ ...command, commandId: newId(), expectedRevision: data.match.revision })
          attempt = 0
          continue
        }
        hold(null)
        onAnswer({ match: data.match, failure, type: command.type, expectedRevision: command.expectedRevision })
      } else if (attempt < ATTEMPTS) await pause(attempt * 700)
    }
    clearTimeout(late)
    setSlow(false)
    delivering.current = false
  }

  function send(intent: Intent, expectedRevision: number) {
    if (current.current) return
    hold({ ...intent, commandId: newId(), expectedRevision })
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

  return {
    pending: pending?.type ?? null,
    /** Yanıt gecikti, komut hâlâ yolda. */
    slow: slow && pending !== null,
    send,
    /** Bağlantı geri geldi, bekleyen komutun akıbeti sorulur. */
    retry: () => void deliver(),
  }
}
