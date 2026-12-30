'use client'

import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from 'react'
import { sound } from '@/audio/sound'
import { countAt, opponent, pipCount, type Board, type Color, type GameState, type Step } from '@/game'
import { mac } from '@/i18n/messages/mac'
import { odul } from '@/i18n/messages/odul'
import type { TurnClock } from '@/live/turn-clock'
import { emptyDraft, reduceDraft, viewDraft, type Draft, type DraftEvent, type From, type To, type Turn } from '@/play/draft'
import type { Heard } from '@/play/hearing'
import { ordersOf, type MatchView, type Treat } from '@/play/match-view'
import { MIN_EVENTS, totalPoints, type Gain, type Points, type Scores } from '@/play/rewards'
import type { Roll } from '@/scene/dice'
import type { Spot } from '@/scene/layout'
import type { MarkKind } from '@/scene/marks'
import type { Contact } from '@/scene/contact'
import type { TableScene } from '@/scene/table-scene'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { PointStar } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Spoken } from '../spoken'
import { UpdateNotice } from '../pwa/update-notice'
import { TableCanvas } from '../table-canvas'
import { useSoundReady } from '../use-sound'
import { Clock } from './clock'
import { contactSound, cueOf } from './cues'
import { DiceTray } from './dice-tray'
import { MatchIntro, type Players } from './match-intro'
import styles from './match-table.module.css'
import { MoveOptions } from './move-options'
import { PlayerSheet } from './player-sheet'
import type { ProfileSource } from './player-source'
import { SayBubble } from './say-bubble'
import { placeOf, spotOf } from './spots'
import { TableNews, type News } from './table-news'
import { useTableInput } from './use-table-input'

type Props = {
  /** Maçın kimliği. Ses olayları bununla bir kez sayılır. */
  id: string
  /** Kararı verilmiş durum. Yerel denemede motor, çevrimiçinde sunucu üretir. */
  state: GameState
  /** Durumu doğuran hamlenin adımları, hamle öncesinden son tahtaya. Verilirse pullar sırayla oynar. */
  route?: readonly Board[]
  /** Sunucunun verdiği sürüm. Hareketi bitince ekrana yazılır, iki cihazın eşitliği buradan denetlenir. */
  revision?: number
  /** Oyuncuların bu maçtan önceki genel puanı. Adların yanında bu, maçın kazancıyla birlikte yazar. Verilmezse puan yazılmaz. */
  base?: Points
  /** Oyuncuların bu maçta kazandıkları. */
  scores?: Scores
  /** Adı verilen oyuncunun karnesi. Verilirse her avatar kendi oyuncusunun profilini açar. */
  profiles?: (name: string) => ProfileSource
  /** Bu sürümün kazandırdıkları. Hareket bitince masada bir kez gösterilir. */
  gains?: readonly Gain[]
  /** Masadaki ikramlar. Yeni gelen yukarıdan iner. */
  treats?: readonly Treat[]
  /** Oyuncuların son hazır sözleri. Yeni gelen, söyleyenin avatarında balon olur. */
  heard?: Heard
  /** Durum satırının başındaki söz düğmesi. */
  talk?: ReactNode
  /** Durumu doğuran son atış. */
  roll: Roll | null
  notice: 'esit' | 'pas' | null
  viewer: Color
  /** Verilmezse oyuncular renkleriyle anılır. */
  players?: Players
  /** Maç yeni eşleşti, önce oyuncular tanıtılır. */
  announce?: boolean
  /** Bu cihazdan oynanan renkler. */
  seats: readonly Color[]
  /** Zar istendi, sonucu henüz gelmedi. */
  waiting: boolean
  onRoll: () => void
  /** Yalnız tamamlanmış yasal turda çağrılır. */
  onSubmit: (steps: readonly Step[]) => void
  /** Tahta dışında da bitebilen maçın sonucu. Verilmezse sonuç durumdan okunur. */
  ending?: MatchView['ending']
  /** Onaylanan hamle gönderildi, yanıtı henüz gelmedi. */
  sending?: boolean
  /** Şu an yeni karar alınmaz: bağlantı yok veya teslim yolda. Taslak durur. */
  locked?: boolean
  /** Süresi işleyen oyuncu. */
  clock?: { readonly seat: Color; readonly time: TurnClock } | null
  /** Durum geçmişten devralındı: zar atılmaz, pul uçmaz, ses çalmaz. */
  still?: boolean
  /** Görünen durumun zarı durdu ve pulları indi. */
  onSettled?: () => void
  /** Oyuncuya gösterilecek sorun. Kuralın yönlendirme metninin yerine geçer. */
  problem?: string | null
  onRestart?: () => void
  /** Sonuç duyurulunca düğmelerin yerine geçen eylemler. */
  after?: ReactNode
  /** Üst şeridin sağındaki denetimler. */
  menu: ReactNode
  onScene?: (scene: TableScene | null) => void
}

/** Ana düğmenin işi değişince kısa süre kapalı kalır, çift dokunuş iki ayrı kararı vermesin. */
const GUARD_MS = 300
/** Oyuncuların tanıtıldığı süre. Masa bu sırada lobideki yerinden oyun yerine süzülür. */
const INTRO_MS = 1900
function useGuard(task: string): boolean {
  const [ready, setReady] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setReady(task), GUARD_MS)
    return () => clearTimeout(timer)
  }, [task])
  return ready === task
}

/** Tahtada tek bakışta sayılmayan pullar. Simge şekliyle ayrılır, adı ekran okuyucuya yazılır. */
function Count({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  if (count === 0) return null
  return (
    <span className={styles.count} role="img" aria-label={name}>
      <svg viewBox="0 0 16 16" aria-hidden="true">{children}</svg>
      <b aria-hidden="true">{count}</b>
    </span>
  )
}

type TagProps = { color: Color; board: Board; active: boolean; won: boolean; players: Players | undefined; points: number | undefined; onProfile: (() => void) | undefined; children: ReactNode }

function PlayerTag({ color, board, active, won, players, points, onProfile, children }: TagProps) {
  const t = useText(mac)
  const reward = useText(odul)
  const { locale } = useLocale()
  const player = players?.[color]
  const avatar = player && <Avatar id={player.avatar} name="" size={40} frame={player.frame} />
  const [broken, off] = [board.bar[color], board.off[color]]
  return (
    <div className={styles.player} data-sirada={active}>
      {player && onProfile
        ? <button type="button" className={styles.profile} aria-label={t('profilAc', { ad: player.name })} aria-haspopup="dialog" onClick={onProfile}>{avatar}</button>
        : avatar}
      <span className={styles.disc} data-renk={color} data-kose={player !== undefined} role={player && 'img'} aria-label={player && t(`renk${color}`)} aria-hidden={!player} />
      <div className={styles.name}>
        <strong>
          {won && <svg className={styles.crown} viewBox="0 0 20 16" role="img" aria-label={t('galip')}><path d="M2 14h16l1-10-5 4-4-7-4 7-5-4z" /></svg>}
          <span>{player ? <PlayerName name={player.name} effect={player.effect} /> : t(`renk${color}`)}</span>
        </strong>
        <small>
          {points !== undefined && (
            <span className={styles.score} role="img" aria-label={reward('puan', { sayi: points })}>
              <PointStar /><b key={points} aria-hidden="true">{new Intl.NumberFormat(locale).format(points)}</b>
            </span>
          )}
          <span>{t('kalanYol', { sayi: pipCount(board, color) })}</span>
          <Count name={t('kirikSayisi', { sayi: broken })} count={broken}><path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM9.5 1.8 6.5 6l3.5 2.5-2.5 5.8" /></Count>
          <Count name={t('toplananSayisi', { sayi: off })} count={off}><path d="M2.5 3.5h11M2.5 8h11M2.5 12.5h11" /></Count>
        </small>
      </div>
      {children}
    </div>
  )
}

const endText = { resign: ['teslimOldun', 'rakipTeslim'], timeout: ['surenDoldu', 'rakipSuresi'] } as const
const winText = { normal: 'kazancNormal', mars: 'kazancMars', katmerli: 'kazancKatmerli' } as const

/** Oynanan maç ekranı: masa, zarlar, taslak hamle ve onay. Zar, pas ve sonuç yalnız dışarıdan gelir. */
export function MatchTable({ id, players, announce = false, state, route, revision, base, scores, profiles, gains, treats, heard, talk, roll, notice, viewer, seats, waiting, ending = null, sending = false, locked = false, clock = null, still = false, problem = null, onRoll, onSubmit, onRestart, onSettled, after, menu, onScene }: Props) {
  const t = useText(mac)
  const reward = useText(odul)
  const scene = useRef<TableScene | null>(null)
  // Süren maça dönünce son atış yeniden atılmaz, zarlar yerinde durur.
  const [restedRoll, setRestedRoll] = useState<number | null>(announce || !roll ? null : roll.id)
  const [stored, setStored] = useState<{ roll: number; draft: Draft } | null>(null)
  const [pointed, setPointed] = useState<From | To | null>(null)
  const [arrived, setArrived] = useState<Board | null>(null)
  const [greeted, setGreeted] = useState(!announce)
  const [tally, setTally] = useState({ revision, scores })
  const [servedCount, setServedCount] = useState(ordersOf(treats ?? []))
  const [news, setNews] = useState<News | null>(null)
  const [profiled, setProfiled] = useState<Color | null>(null)
  useSoundReady()
  useEffect(() => {
    if (greeted) return
    sound().play('eslesme', { key: `${id} eslesme` })
    const timer = setTimeout(() => setGreeted(true), INTRO_MS)
    return () => clearTimeout(timer)
  }, [id, greeted])
  // Tanıtım, masa ekrana gelmeden bitmez.
  const introduced = greeted && (!announce || arrived !== null)

  if (still && roll && restedRoll !== roll.id) setRestedRoll(roll.id)
  const result = ending ?? (state.phase === 'over' ? { ...state.result, reason: 'board' as const } : null)
  const ended = result !== null
  const rolling = waiting || (roll !== null && roll.id !== restedRoll)
  const turn = useMemo((): Turn | null => (state.phase === 'move' && !ended ? state : null), [state, ended])
  const draft = turn && stored && stored.roll === roll?.id ? stored.draft : emptyDraft
  const view = useMemo(() => turn && viewDraft(turn, draft), [turn, draft])
  const mayPlay = introduced && !rolling && turn !== null && seats.includes(turn.player)
  const frozen = sending || locked
  const player = mayPlay && !frozen ? turn.player : null

  const dispatch = (event: DraftEvent) => {
    if (!mayPlay || frozen || !roll) return
    setPointed(null)
    setStored(now => ({ roll: roll.id, draft: reduceDraft(turn, now?.roll === roll.id ? now.draft : emptyDraft, event) }))
  }
  const { pointer, hover } = useTableInput({
    scene, player, dispatch, sources: view?.sources ?? [],
    targetsOf: from => (turn ? viewDraft(turn, { ...draft, selected: from, choice: null }).targets : []),
  })

  const path = useMemo(() => view?.path ?? route ?? [state.board], [view, route, state.board])
  const lit: Spot | null = player && pointed !== null ? spotOf(player, pointed) : hover
  const marks = useMemo(() => {
    const color = player ?? viewer
    if (!player || !view) return { player: color, hover: null, marks: { sources: [], selected: null, targets: [] } }
    const { selected, sources, targets } = view
    const board = view.path.at(-1)!
    const kind = (to: To): MarkKind => (to === 'off' ? 'off' : countAt(board, opponent(player), to) === 1 ? 'hit' : 'move')
    return {
      player: color,
      hover: lit,
      marks: {
        selected: selected === null ? null : spotOf(player, selected),
        sources: (selected === null ? sources : [selected]).map(from => spotOf(player, from)),
        targets: (draft.choice ? [draft.choice] : targets).map(({ to }) => ({ spot: spotOf(player, to), kind: kind(to) })),
      },
    }
  }, [player, viewer, view, draft.choice, lit])

  // Önce hamle görünür: sıra ve sonuç, son pul masaya inince duyurulur.
  const landed = introduced && !rolling && arrived === path.at(-1)
  const over = ended && landed
  // Puan ve kazanç, onu doğuran zar durup pullar inince görünür. Geçmişten devralınan kazanç yeniden kutlanmaz.
  if ((landed || still) && tally.revision !== revision) {
    setTally({ revision, scores })
    if (!still && gains && gains.length > 0) setNews({ gains })
  }
  if (treats && ordersOf(treats) > servedCount) {
    setServedCount(ordersOf(treats))
    setNews({ treat: treats.at(-1)! })
  }
  useEffect(() => {
    if (news && 'gains' in news) scene.current?.reward(news.gains, viewer)
  }, [news, viewer])
  const cue = landed ? cueOf(state, roll, seats, result?.winner) : null
  const [cueKey, cueSound] = [cue && `${id} ${cue.key}`, cue?.sound]
  const missed = useRef<string | null>(null)
  useEffect(() => {
    if (!cueKey || !cueSound) return
    // Ekran yokken gelen sıra veya sonuç, dönünce de duyurulmaz.
    if (still) missed.current = cueKey
    else if (missed.current !== cueKey) sound().play(cueSound, { key: cueKey, delay: 260 })
  }, [cueKey, cueSound, still])
  const settled = useEffectEvent(() => onSettled?.())
  useEffect(() => {
    if (landed) settled()
  }, [landed, state])
  useEffect(() => {
    if (over) scene.current?.glint()
  }, [over])
  const hear = ({ kind, strength, x, delay }: Contact) => {
    sound().play(contactSound[kind], { strength, delay, pan: x / 16 })
  }

  const connect = (table: TableScene | null) => {
    scene.current = table
    onScene?.(table)
  }

  const acting = !ended && (state.phase === 'roll' || state.phase === 'move') ? state.player : null
  const mayRoll = !rolling && !ended && !frozen && (state.phase === 'opening' || (state.phase === 'roll' && seats.includes(state.player)))
  const started = draft.moves.length > 0
  const task = rolling ? 'bekle' : `${ended ? 'over' : state.phase} ${roll?.id ?? 0}`
  const ready = useGuard(task)

  const submit = () => {
    sound().play('kabul')
    onSubmit(draft.moves.flat())
  }

  /** Tek renkten oynayan oyuncuya renk değil, sıranın kimde olduğu söylenir. */
  const turnText = (color: Color) => t(seats.length > 1 ? `sira${color}` : seats.includes(color) ? 'siraSende' : 'siraRakipte')
  /** Pas kendiliğinden geçer, oyuncu nedenini okur: kırık pul giremedi veya oynanacak hamle yok. */
  const passText = (color: Color) => {
    if (seats.length > 1) return t(`pas${color}`)
    const shut = state.board.bar[color] > 0
    return seats.includes(color) ? t(shut ? 'pasSenKapali' : 'pasSen') : t(shut ? 'pasRakipKapali' : 'pasRakip')
  }
  /** Açılışın iki zarı ayrı renktedir. Kazanan onları oynar, yeniden atmaz. */
  const opened = roll !== null && roll.colors[0] !== roll.colors[1] && seats.length === 1
  /** Oyuncunun bu maçtan kazandığı. Çok kısa maç cüzdana yazılmaz. */
  const earned = (): string[] => {
    if (!tally.scores || !revision) return []
    if (revision <= MIN_EVENTS) return [reward('macKisa')]
    const { points, gold } = tally.scores[viewer]
    return [...(points > 0 ? [reward('puan', { sayi: points })] : []), ...(gold > 0 ? [reward('altin', { sayi: gold })] : [])]
  }
  const points = base && tally.scores && totalPoints(base, tally.scores, tally.revision ?? 0, over)
  const status = () => {
    if (rolling && !problem) return t('zarlarHavada')
    if (result) {
      if (!over) return ''
      const cause = result.reason === 'board' ? '' : `${t(endText[result.reason][result.winner === viewer ? 1 : 0])} `
      return [`${cause}${t(winText[result.kind])}`, ...earned()].join(' · ')
    }
    if (problem) return problem
    if (sending) return t('gonderiliyor')
    if (state.phase === 'opening') return t(notice === 'esit' ? 'esitAcilis' : 'acilis')
    if (state.phase === 'roll') return notice === 'pas' ? passText(opponent(state.player)) : turnText(state.player)
    if (!turn || !roll) return ''
    // Zarlar alt satırda durur, kime ait olduklarını yazı söyler.
    if (!mayPlay || !view) return opened ? t('acilisRakip') : t('rakipOynuyor', { ilk: roll.dice[0], ikinci: roll.dice[1] })
    if (opened && !started && view.selected === null) return t('acilisSen')
    if (draft.choice) return t('nasilOynansin')
    if (view.complete) return t('turTamam')
    if (view.selected === 'bar') return t('onceKirik')
    return t(view.selected === null ? 'pulSec' : 'hedefSec')
  }

  // Oynanan zarlar bir sonraki atışa kadar kalır. Oynandıysa hakları bitmiş, pasta ve eşitlikte duruyor görünür.
  const remaining = view?.remaining ?? (notice && roll ? [...roll.dice, ...(roll.dice[0] === roll.dice[1] ? roll.dice : [])] : [])
  const won = result?.winner ?? null
  const verdict = won && (seats.length > 1 ? t(`kazandi${won}`) : t(seats.includes(won) ? 'kazandin' : 'kaybettin'))
  return (
    <main className={styles.match} data-surum={landed ? revision : undefined}>
      <TableCanvas
        path={path}
        instant={still}
        viewer={viewer}
        marks={marks}
        // Açılış zarları tanıtımdan sonra atılır, oyuncular ikisini de görür.
        roll={waiting ? { waiting: acting ? [acting, acting] : ['A', 'B'] } : introduced ? roll : null}
        rested={!rolling}
        treats={treats}
        {...(players && { sets: players })}
        onRest={() => { if (roll && introduced) setRestedRoll(roll.id) }}
        onArrive={setArrived}
        onContact={hear}
        pointer={pointer}
        onTap={spot => { if (player) dispatch({ type: 'tap', at: placeOf(player, spot) }) }}
        onScene={connect}
      />
      <header className={styles.top}>
        <PlayerTag color={opponent(viewer)} board={path.at(-1)!} active={!rolling && acting === opponent(viewer)} won={over && won === opponent(viewer)} players={players} points={points?.[opponent(viewer)]} onProfile={profiles && (() => setProfiled(opponent(viewer)))}>
          {heard && <SayBubble matchId={id} say={heard[opponent(viewer)]} own={false} />}
        </PlayerTag>
        <div className={styles.menu}>{menu}</div>
      </header>
      <TableNews news={news} viewer={viewer} onDone={shown => setNews(now => (now === shown ? null : now))} />
      <section className={styles.panel}>
        {!introduced && players ? <MatchIntro players={players} viewer={viewer} /> : (
          <>
            <div className={`${styles.row} ${styles.own}`}>
              <PlayerTag color={viewer} board={path.at(-1)!} active={!rolling && acting === viewer} won={over && won === viewer} players={players} points={points?.[viewer]} onProfile={profiles && (() => setProfiled(viewer))}>
                {heard && <SayBubble matchId={id} say={heard[viewer]} own />}
              </PlayerTag>
              <DiceTray
                roll={roll}
                rolling={rolling}
                remaining={remaining}
                chosen={draft.die}
                onChoose={mayPlay ? die => dispatch({ type: 'die', die }) : undefined}
              />
            </div>
            {over && <h1 className={styles.result}>{verdict}</h1>}
            <div className={styles.row}>
              {talk}
              <p className={styles.status} role="status">
                {!rolling && roll && <Spoken>{t('zarSonucu', { ilk: roll.dice[0], ikinci: roll.dice[1] })}. </Spoken>}
                {status()}
              </p>
              {/* Süre hep aynı yerde işler, kimin olduğunu yanındaki yazı söyler. */}
              {clock && <Clock time={clock.time} own={clock.seat === viewer} />}
            </div>
            {player && view && !view.complete && (
              <MoveOptions player={player} view={view} choice={draft.choice} dispatch={dispatch} onPoint={setPointed} />
            )}
            <div className={styles.actions}>
              {mayPlay && <Button tone="ikincil" disabled={!started || frozen} onClick={() => dispatch({ type: 'undo' })}>{t('geriAl')}</Button>}
              {mayPlay && (
                <Button tone="ana" disabled={!ready || frozen || !view?.complete} onClick={submit}>{t('hamleyiOnayla')}</Button>
              )}
              {!ended && !mayPlay && (
                <Button tone="ana" disabled={!ready || !mayRoll} onClick={onRoll}>{t('zarAt')}</Button>
              )}
              {over && onRestart && (
                <Button tone="ana" disabled={!ready} onClick={onRestart}>{t('tekrarOyna')}</Button>
              )}
              {over && after}
            </div>
          </>
        )}
      </section>
      {profiled && players && profiles && (
        <PlayerSheet player={players[profiled]} own={profiled === viewer} points={points?.[profiled]} source={profiles(players[profiled].name)} onClose={() => setProfiled(null)} />
      )}
      {over && <UpdateNotice floating />}
    </main>
  )
}
