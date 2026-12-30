'use client'

import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Bond, Friend, FriendBook } from '@/friends'
import { arkadas } from '@/i18n/messages/arkadas'
import { lobi } from '@/i18n/messages/lobi'
import { odul } from '@/i18n/messages/odul'
import type { Player } from '@/play/match-view'
import { nameKey, nameLength } from '@/profile-name'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { PointStar } from '../coin'
import { Field } from '../field'
import { useLocale, useText } from '../locale-provider'
import { PlayerName } from '../player-name'
import { RowButton } from '../row-button'
import { RowOpener } from '../row-opener'
import { Sheet } from '../sheet'
import { Spoken } from '../spoken'
import styles from './friends.module.css'

export type FriendActions = {
  /** Adını yazdığı oyuncuya istek gönderir. */
  ask: (name: string) => Promise<{ bond: Bond | null; failure: Failure | null }>
  accept: (id: string) => Promise<Failure | null>
  /** Reddeder, geri çeker veya arkadaşlığı bitirir. */
  remove: (id: string) => Promise<Failure | null>
}
type Props = FriendActions & {
  book: FriendBook
  /** Maça davet eder. Başarılı davetin ardından bekleme ekranına geçilir. */
  invite: (name: string) => Promise<Failure | null>
  /** Oyuncunun profilini açar. */
  onOpen: (player: Player) => void
  alerts?: ReactNode
}

/** Satırın düğmeler dışındaki her yeri oyuncunun profilini açar. */
function Row({ friend, onOpen, children }: { friend: Friend; onOpen: (player: Player) => void; children: ReactNode }) {
  const { name, avatar, frame, effect, points } = friend
  const t = useText(odul)
  const { locale } = useLocale()
  return (
    <li className={styles.row}>
      <Avatar id={avatar} name="" size={40} frame={frame} />
      <span className={styles.name}><PlayerName name={name} effect={effect} /></span>
      <span className={styles.points}><PointStar /><span aria-hidden="true">{new Intl.NumberFormat(locale).format(points)}</span><Spoken>{t('puan', { sayi: points })}</Spoken></span>
      <RowOpener name={name} onOpen={() => onOpen(friend)} />
      <span className={styles.actions}>{children}</span>
    </li>
  )
}

function Group({ title, friends, onOpen, children }: { title: string; friends: readonly Friend[]; onOpen: (player: Player) => void; children: (friend: Friend) => ReactNode }) {
  if (friends.length === 0) return null
  return (
    <section className={styles.group}>
      <h2>{title}</h2>
      <ul>{friends.map(friend => <Row key={friend.id} friend={friend} onOpen={onOpen}>{children(friend)}</Row>)}</ul>
    </section>
  )
}

type Note = { readonly key: 'gonderildi' | 'artikArkadas' | 'silindi' | 'geriCekildi' | 'cikarildi'; readonly name: string }

/** Arkadaşlarım: adla istek gönderme, gelen istekler, arkadaşlar ve yanıt bekleyenler. */
export function Friends({ book, ask, accept, remove, invite, onOpen, alerts }: Props) {
  const t = useText(arkadas)
  const l = useText(lobi)
  const failureText = useFailureText()
  const [name, setName] = useState('')
  const [refused, setRefused] = useState<Failure | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [note, setNote] = useState<Note | null>(null)
  const [busy, setBusy] = useState(false)
  const [leaving, setLeaving] = useState<Friend | null>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  function begin() {
    setBusy(true)
    setNote(null)
    setRefused(null)
    setFailure(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    begin()
    const { bond, failure: failed } = await ask(name)
    setBusy(false)
    setRefused(failed)
    if (!bond) return
    setNote({ key: bond === 'friends' ? 'artikArkadas' : 'gonderildi', name: name.trim() })
    setName('')
  }

  /** Düğme satırıyla birlikte kaybolur, odak sonucu söyleyen yazıya geçer. */
  async function change(work: Promise<Failure | null>, done: Note | null) {
    begin()
    const failed = await work
    setBusy(false)
    setFailure(failed)
    if (!failed) setNote(done)
    status.current?.focus({ preventScroll: !failed })
  }

  // Oyuncu adı farklı yazmış olabilir (“sule” ile “Şule”), sonuçta gerçek ad görünür.
  const named = note && ([...book.sent, ...book.friends].find(friend => nameKey(friend.name) === nameKey(note.name))?.name ?? note.name)
  const empty = book.friends.length + book.received.length + book.sent.length === 0
  return (
    <div className={styles.friends}>
      <form className={styles.form} onSubmit={submit}>
        <Field label={t('adEtiket')} hint={t('adIpucu')} failure={refused} value={name} onChange={event => setName(event.target.value)} maxLength={2 * nameLength.max} autoComplete="off" autoCapitalize="words" enterKeyHint="send" required />
        <Button tone="ana" type="submit" disabled={busy || name.trim().length < nameLength.min}>{t('gonder')}</Button>
      </form>
      <p ref={status} role="status" tabIndex={-1} className={failure ? styles.failure : styles.note}>{failure ? failureText(failure) : note ? t(note.key, { ad: named! }) : ''}</p>
      {!empty && <p className={styles.note}>{t('dokun')}</p>}
      <Group title={t('gelen')} friends={book.received} onOpen={onOpen}>
        {friend => (
          <>
            <RowButton strong name={friend.name} busy={busy} onClick={() => change(accept(friend.id), { key: 'artikArkadas', name: friend.name })}>{t('kabul')}</RowButton>
            <RowButton name={friend.name} busy={busy} onClick={() => change(remove(friend.id), { key: 'silindi', name: friend.name })}>{t('sil')}</RowButton>
          </>
        )}
      </Group>
      <Group title={t('liste')} friends={book.friends} onOpen={onOpen}>
        {friend => (
          <>
            <RowButton strong name={friend.name} busy={busy} onClick={() => change(invite(friend.name), null)}>{t('davetEt')}</RowButton>
            <RowButton name={friend.name} busy={busy} onClick={() => { setLeaving(friend); dialog.current?.showModal() }}>{t('cikar')}</RowButton>
          </>
        )}
      </Group>
      <Group title={t('giden')} friends={book.sent} onOpen={onOpen}>
        {friend => <RowButton name={friend.name} busy={busy} onClick={() => change(remove(friend.id), { key: 'geriCekildi', name: friend.name })}>{t('geriCek')}</RowButton>}
      </Group>
      {empty && <p className={styles.note}>{t('bos')}</p>}
      {alerts}
      <Sheet ref={dialog} title={t('cikarBaslik')} closeText={l('vazgec')}>
        <p>{leaving && t('cikarMetin', { ad: leaving.name })}</p>
        <Button tone="tehlike" onClick={() => {
          dialog.current?.close()
          if (leaving) void change(remove(leaving.id), { key: 'cikarildi', name: leaving.name })
        }}>{t('cikar')}</Button>
      </Sheet>
    </div>
  )
}
