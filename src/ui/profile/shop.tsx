'use client'

import { useRef, useState } from 'react'
import { isSpecialAvatar, specialAvatarIds } from '@/avatars'
import { avatarNames } from '@/i18n/avatar-names'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import type { Player } from '@/play/match-view'
import { effectIds, frameIds, isFrameId, itemPrices, type EffectId, type FrameId, type ItemId, type Look } from '@/shop'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { Coin } from '../coin'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import styles from './shop.module.css'

export type ShopActions = {
  /** Alır ve takar. Sahip olunan ürünü yalnız takar. */
  take: (item: ItemId) => Promise<Failure | null>
  wear: (frame: FrameId | null, effect: EffectId | null) => Promise<Failure | null>
}
type Props = ShopActions & { player: Player; gold: number; owned: readonly ItemId[] }

/** Oyuncunun ürünü takmış hali. */
const dressed = (look: Look, item: ItemId): Look =>
  isSpecialAvatar(item) ? { ...look, avatar: item } : isFrameId(item) ? { ...look, frame: item } : { ...look, effect: item }
const isWorn = ({ avatar, frame, effect }: Look, item: ItemId) => [avatar, frame, effect].some(worn => worn === item)

const groups = [['avatarlar', specialAvatarIds], ['cerceveler', frameIds], ['efektler', effectIds]] as const

/** Dükkân. Dokunulan ürün önce oyuncunun kendi adı ve avatarı üstünde görünür, alma kararı orada verilir. */
export function Shop({ player, gold, owned, take, wear }: Props) {
  const t = useText(odul)
  const { locale } = useLocale()
  const failureText = useFailureText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [item, setItem] = useState<ItemId>(specialAvatarIds[0])
  const [pending, setPending] = useState(false)
  const [note, setNote] = useState<Failure | 'alindi' | null>(null)

  const nameOf = (id: ItemId) => (isSpecialAvatar(id) ? avatarNames[locale][id] : shopNames[locale][id])
  const priceOf = (id: ItemId) => t('altin', { sayi: itemPrices[id] })
  const label = (id: ItemId) => (isWorn(player, id) ? t('takiliAd', { ad: nameOf(id) })
    : owned.includes(id) ? t('alinmis', { ad: nameOf(id) }) : t('fiyatli', { ad: nameOf(id), fiyat: priceOf(id) }))

  function open(id: ItemId) {
    setItem(id)
    setNote(null)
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
  const missing = itemPrices[item] - gold
  return (
    <div className={styles.shop}>
      {groups.map(([title, ids]) => (
        <section key={title} aria-label={t(title)}>
          <h3>{t(title)}</h3>
          <ul className={styles.items}>
            {ids.map(id => (
              <li key={id}>
                <button type="button" className={styles.item} data-takili={isWorn(player, id)} onClick={() => open(id)}>
                  <Spoken>{label(id)}</Spoken>
                  <span className={styles.sample} data-tur={title} aria-hidden="true">
                    {title === 'efektler' ? <PlayerName name={player.name} effect={dressed(player, id).effect} />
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

      <Sheet ref={dialog} title={nameOf(item)}>
        <div className={styles.fitting}>
          <Avatar id={look.avatar} name="" size={132} frame={look.frame} />
          <strong><PlayerName name={player.name} effect={look.effect} /></strong>
        </div>
        <p role="status" className={note && note !== 'alindi' ? styles.failure : styles.note}>
          {note === 'alindi' ? t('alindi') : note ? failureText(note)
            : !has && missing > 0 ? t('eksik', { fiyat: t('altin', { sayi: missing }) })
              : worn && isSpecialAvatar(item) ? t('avatarDegis') : ''}
        </p>
        {!has && <Button tone="ana" disabled={pending || missing > 0} onClick={() => run(() => take(item), true)}>{t('al', { fiyat: priceOf(item) })}</Button>}
        {has && !worn && <Button tone="ana" disabled={pending} onClick={() => run(() => take(item), false)}>{t('tak')}</Button>}
        {worn && !isSpecialAvatar(item) && (
          <Button tone="ikincil" disabled={pending} onClick={() => run(() => (isFrameId(item) ? wear(null, player.effect) : wear(player.frame, null)), false)}>{t('cikar')}</Button>
        )}
      </Sheet>
    </div>
  )
}
