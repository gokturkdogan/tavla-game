'use client'

import { relative, type Color } from '@/game'
import { mac } from '@/i18n/messages/mac'
import type { DraftEvent, DraftView, From, Route, Target, To } from '@/play/draft'
import { useText } from '../locale-provider'
import { DieFace } from './dice-tray'
import styles from './move-options.module.css'

type Props = {
  player: Color
  view: DraftView
  choice: Target | null
  dispatch: (event: DraftEvent) => void
  /** Düğmenin üstünde durulan yer masada da büyür. */
  onPoint: (place: From | To | null) => void
}

const Dice = ({ route, player }: { route: Route; player: Color }) => (
  <span className={styles.dice}>{route.steps.map((step, i) => <DieFace key={i} value={step.die} color={player} />)}</span>
)

/** Masadaki seçimin düğmeli karşılığı: hedefler, yol sorusu ve klavye için oynanabilir pullar. */
export function MoveOptions({ player, view, choice, dispatch, onPoint }: Props) {
  const t = useText(mac)
  const { selected, sources, targets } = view
  const point = (place: From | To) => ({
    onPointerEnter: () => onPoint(place), onPointerLeave: () => onPoint(null),
    onFocus: () => onPoint(place), onBlur: () => onPoint(null),
  })

  if (choice) {
    return (
      <div className={styles.options} role="group" aria-label={t('nasilOynansin')}>
        {choice.routes.map(route => {
          const zar = route.steps[0]!.die
          return (
            <button key={route.steps.map(step => step.die).join()} type="button" onClick={() => dispatch({ type: 'choose', route })}>
              <Dice route={route} player={player} />
              <span>{t(route.steps.length > 1 ? 'onceBuZar' : 'buZarla', { zar })}</span>
              {route.hits && <small>{t('kirar')}</small>}
            </button>
          )
        })}
        <button type="button" className={styles.back} onClick={() => dispatch({ type: 'cancel' })}>{t('vazgec')}</button>
      </div>
    )
  }
  if (selected !== null) {
    return (
      <div className={styles.options} role="group" aria-label={t('hedefler')}>
        {targets.map(({ to, hits, routes }) => (
          <button key={to} type="button" data-tur={to === 'off' ? 'topla' : hits ? 'kir' : 'git'} onClick={() => dispatch({ type: 'tap', at: to })} {...point(to)}>
            <Dice route={routes[0]!} player={player} />
            <span>{to === 'off' ? t('topla') : t('hane', { hane: relative(player, to) })}</span>
            {hits && <small>{t('kirar')}</small>}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className={styles.sources} role="group" aria-label={t('pullar')}>
      {sources.map(from => (
        <button key={from} type="button" onClick={() => dispatch({ type: 'tap', at: from })} {...point(from)}>
          {from === 'bar' ? t('bardanGir') : t('hanedenOyna', { hane: relative(player, from) })}
        </button>
      ))}
    </div>
  )
}
