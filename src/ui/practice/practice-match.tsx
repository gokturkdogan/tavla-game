'use client'

import { useMemo } from 'react'
import { antrenman } from '@/i18n/messages/antrenman'
import { mac } from '@/i18n/messages/mac'
import type { BotLevel } from '@/play/bot'
import type { SeatedPlayer } from '@/play/match-view'
import { plainSets } from '@/shop'
import { Button } from '../button'
import { useText } from '../locale-provider'
import type { Players } from '../match/match-intro'
import { MatchMenu } from '../match/match-menu'
import { MatchTable } from '../match/match-table'
import { BOT, PLAYER, usePractice, type Rehearsal } from './use-practice'

type Props = { player: SeatedPlayer; level: BotLevel; rehearsal: Rehearsal; onLeave: () => void; onChangeLevel: () => void }

/** Bilgisayara karşı el. Masa çevrimiçi maçla aynıdır, süre, söz, ikram ve puan yoktur. */
export function PracticeMatch({ player, level, rehearsal, onLeave, onChangeLevel }: Props) {
  const t = useText(antrenman)
  const m = useText(mac)
  const { onRestart, ...match } = usePractice(level, rehearsal)
  const name = t('bilgisayar', { zorluk: t(level) })
  const players = useMemo((): Players => ({
    [PLAYER]: player,
    [BOT]: { name, avatar: 'robot', frame: null, effect: null, ...plainSets },
  }), [player, name])
  return (
    <MatchTable
      {...match}
      players={players}
      viewer={PLAYER}
      seats={[PLAYER]}
      menu={<MatchMenu over={match.state.phase === 'over'} leaveNote={t('yarimKalir')} onLeave={onLeave} />}
      after={(
        <>
          <Button tone="ikincil" onClick={onChangeLevel}>{t('zorlukDegistir')}</Button>
          <Button tone="ana" onClick={onRestart}>{m('tekrarOyna')}</Button>
        </>
      )}
    />
  )
}
