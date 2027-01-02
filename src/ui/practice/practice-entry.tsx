'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { initialState } from '@/game'
import { antrenman } from '@/i18n/messages/antrenman'
import { mac } from '@/i18n/messages/mac'
import { botLevels, type BotLevel } from '@/play/bot'
import type { SeatedPlayer } from '@/play/match-view'
import { BackButton } from '../back-button'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { Screen } from '../screen'
import { useSoundReady } from '../use-sound'
import { PracticeMatch } from './practice-match'
import styles from './practice.module.css'
import type { Rehearsal } from './use-practice'

const fair: Rehearsal = { start: initialState, script: [] }

function LevelScreen({ onPick, onBack }: { onPick: (level: BotLevel) => void; onBack: () => void }) {
  const t = useText(antrenman)
  const m = useText(mac)
  useSoundReady()
  return (
    <Screen title={t('baslik')} text={t('metin')} back={<BackButton label={m('lobiyeDon')} onClick={onBack} />}>
      <div className={styles.levels} role="group" aria-label={t('zorluk')}>
        <p aria-hidden="true">{t('zorluk')}</p>
        {botLevels.map(level => <Button key={level} tone="ikincil" onClick={() => onPick(level)}>{t(level)}</Button>)}
      </div>
    </Screen>
  )
}

/** Antrenman sayfası: önce zorluk, sonra masa. `rehearsal` yalnız önizlemede verilir. */
export function PracticeEntry({ player, rehearsal = fair }: { player: SeatedPlayer; rehearsal?: Rehearsal }) {
  const router = useRouter()
  const [level, setLevel] = useState<BotLevel | null>(null)
  const leave = () => router.push('/')
  if (!level) return <LevelScreen onPick={setLevel} onBack={leave} />
  return <PracticeMatch player={player} level={level} rehearsal={rehearsal} onLeave={leave} onChangeLevel={() => setLevel(null)} />
}
