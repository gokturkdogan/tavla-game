'use client'

import { useRef, useState } from 'react'
import { isSpecialAvatar, specialAvatarIds } from '@/avatars'
import { avatarNames } from '@/i18n/avatar-names'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import type { SeatedPlayer } from '@/play/match-view'
import { boardSetIds, checkerSetIds, diceSetIds, effectIds, frameIds, isFrameId, itemPrices, wearKindOf, type BoardSetId, type CheckerSetId, type DiceSetId, type ItemId, type Look, type Sets, type WearKind } from '@/shop'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { Coin } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { Picture } from '../picture'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import { SetStage } from './set-stage'
import styles from './shop.module.css'

export type ShopActions = {
  /** Alır ve takar. Sahip olunan ürünü yalnız takar. */
  take: (item: ItemId) => Promise<Failure | null>
  /** Takılı ürünü değiştirir. Null çıkarır. */
  wear: (kind: WearKind, item: ItemId | null) => Promise<Failure | null>
}
type Props = ShopActions & { player: SeatedPlayer; gold: number; owned: readonly ItemId[] }

/** Oyuncunun ürünü takmış hali. */
const dressed = (look: Look & Sets, item: ItemId): Look & Sets => ({ ...look, [wearKindOf(item) ?? 'avatar']: item })
const isWorn = (look: Look & Sets, item: ItemId) => look[wearKindOf(item) ?? 'avatar'] === item
const isCheckers = (item: ItemId): item is CheckerSetId => wearKindOf(item) === 'checkers'
const isDice = (item: ItemId): item is DiceSetId => wearKindOf(item) === 'dice'
const isBoard = (item: ItemId): item is BoardSetId => wearKindOf(item) === 'board'

const groups = [
  ['pullar', 'suzPullar', checkerSetIds], ['zarlar', 'suzZarlar', diceSetIds], ['tahtalar', 'suzTahtalar', boardSetIds],
  ['avatarlar', 'suzAvatarlar', specialAvatarIds], ['cerceveler', 'suzCerceveler', frameIds], ['efektler', 'suzEfektler', effectIds],
] as const
type Filter = 'tumu' | 'benim' | (typeof groups)[number][0]
const filters = [['tumu', 'tumu'], ['benim', 'benim'], ...groups.map(([title, short]) => [title, short] as const)] as const

/** Dükkân. Dokunulan ürün önce denenir, alma kararı orada verilir: görünüş oyuncunun kendi adı ve avatarı üstünde, pul oynatılarak, zar atılarak. */
export function Shop({ player, gold, owned, take, wear }: Props) {
  const t = useText(odul)
  const { locale } = useLocale()
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [item, setItem] = useState<ItemId>(groups[0][2][0])
  /** Canlı gösteri yalnız kutu açıkken çizilir. */
  const [shown, setShown] = useState(false)
  const [filter, setFilter] = useState<Filter>('tumu')
  const [pending, setPending] = useState(false)
  const [note, setNote] = useState<Failure | 'alindi' | null>(null)

  const nameOf = (id: ItemId) => (isSpecialAvatar(id) ? avatarNames[locale][id] : shopNames[locale][id])
  const priceOf = (id: ItemId) => t('altin', { sayi: itemPrices[id] })
  const label = (id: ItemId) => (isWorn(player, id) ? t('takiliAd', { ad: nameOf(id) })
    : owned.includes(id) ? t('alinmis', { ad: nameOf(id) }) : t('fiyatli', { ad: nameOf(id), fiyat: priceOf(id) }))

  function open(id: ItemId) {
    setItem(id)
    setNote(null)
    setShown(true)
    dialog.current?.showModal()
  }

  async function run(work: () => Promise<Failure | null>, bought: boolean) {
    setPending(true)
    setNote(null)
    const failed = await work()
    setPending(false)
    if (failed) setNote(failed)
    else if (bought) setNote('alindi')
    else dialog.current?.close()
  }

  const look = dressed(player, item)
  const has = owned.includes(item)
  const worn = isWorn(player, item)
  const kind = wearKindOf(item)
  const missing = itemPrices[item] - gold
  const shelves = groups.map(([title, , ids]) => ({ title, ids: ids.filter((id: ItemId) => filter !== 'benim' || owned.includes(id)) }))
    .filter(({ title, ids }) => ids.length > 0 && (filter === 'tumu' || filter === 'benim' || filter === title))
  return (
    <div className={styles.shop}>
      <div className={styles.filters} role="group" aria-label={t('suz')}>
        {filters.map(([id, short]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(short)}</button>)}
      </div>
      {shelves.length === 0 && <p className={styles.note}>{t('hicYok')}</p>}
      {shelves.map(({ title, ids }) => (
        <section key={title} aria-label={t(title)}>
          <h3>{t(title)}</h3>
          <ul className={styles.items}>
            {ids.map(id => (
              <li key={id}>
                <button type="button" className={styles.item} data-takili={isWorn(player, id)} onClick={() => open(id)}>
                  <Spoken>{label(id)}</Spoken>
                  <span className={styles.sample} data-tur={title} aria-hidden="true">
                    {title === 'efektler' ? <PlayerName name={player.name} effect={dressed(player, id).effect} />
                      : isCheckers(id) || isDice(id) || isBoard(id) ? <Picture src={`/sets/${id}.webp`} alt="" width={112} height={80} />
                        : <Avatar id={dressed(player, id).avatar} name="" size={56} frame={isFrameId(id) ? id : null} />}
                  </span>
                  <span className={styles.name} aria-hidden="true">{nameOf(id)}</span>
                  <span className={styles.price} aria-hidden="true">
                    {isWorn(player, id) ? `✓ ${t('takili')}` : owned.includes(id) ? t('senin') : <><Coin />{itemPrices[id]}</>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className={styles.note}>{t('ikramNotu')}</p>

      <Sheet ref={dialog} title={nameOf(item)} wide onClose={() => setShown(false)}>
        <div className={styles.box}>
          <div className={styles.trial}>
            {isCheckers(item) ? shown && <SetStage key={item} kind="checkers" id={item} checkers={player.checkers} />
              : isDice(item) ? shown && <SetStage key={item} kind="dice" id={item} checkers={player.checkers} />
                : isBoard(item) ? shown && <SetStage key={item} kind="board" id={item} checkers={player.checkers} />
                  : (
                    <div className={styles.fitting}>
                      <Avatar id={look.avatar} name="" size={132} frame={look.frame} />
                      <strong><PlayerName name={player.name} effect={look.effect} /></strong>
                    </div>
                  )}
          </div>
          <div className={styles.deal}>
            <p role="status" className={note && note !== 'alindi' ? styles.failure : styles.note}>
              {note === 'alindi' ? t('alindi') : note ? failureText(note)
                : !has && missing > 0 ? t('eksik', { fiyat: t('altin', { sayi: missing }) })
                  : worn && !kind ? t('avatarDegis') : isCheckers(item) ? t('pulNotu') : isDice(item) ? t('zarNotu') : isBoard(item) ? t('tahtaNotu') : ''}
            </p>
            {!has && <Button tone="ana" disabled={pending || missing > 0} onClick={() => run(() => take(item), true)}>{t('al', { fiyat: priceOf(item) })}</Button>}
            {has && !worn && <Button tone="ana" disabled={pending} onClick={() => run(() => take(item), false)}>{t('tak')}</Button>}
            {worn && kind && <Button tone="ikincil" disabled={pending} onClick={() => run(() => wear(kind, null), false)}>{t('cikar')}</Button>}
          </div>
        </div>
      </Sheet>
    </div>
  )
}
