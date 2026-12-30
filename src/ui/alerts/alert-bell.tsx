'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Alert } from '@/friends'
import { arkadas } from '@/i18n/messages/arkadas'
import { bildirim } from '@/i18n/messages/bildirim'
import type { Player } from '@/play/match-view'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { Button } from '../button'
import { IconButton } from '../icon-button'
import { useLocale, useText } from '../locale-provider'
import { RowButton } from '../row-button'
import { RowOpener } from '../row-opener'
import { closeSheet, Sheet } from '../sheet'
import { Spoken } from '../spoken'
import { ago } from './ago'
import styles from './alerts.module.css'
import type { AnswerInvite } from './invite-banner'

export type AlertActions = {
  accept: (id: string) => Promise<Failure | null>
  remove: (id: string) => Promise<Failure | null>
  answerInvite: AnswerInvite
  /** Kabul haberlerini görüldü sayar. */
  seen: () => void
}
type Props = AlertActions & {
  alerts: readonly Alert[]
  /** Satırdaki oyuncunun profilini açar. */
  onOpen: (player: Player) => void
  onOpenFriends: () => void
}

/** Panel açıldığı an. Haber hemen görüldü sayılır, o açılışta yine yeni görünür. */
type Opening = { readonly at: number; readonly fresh: ReadonlySet<string> }
const openingOf = (alerts: readonly Alert[]): Opening => ({ at: Date.now(), fresh: new Set(alerts.filter(({ fresh }) => fresh).map(({ id }) => id)) })

function useAlertText() {
  const t = useText(bildirim)
  const f = useText(arkadas)
  return ({ kind, name }: Alert) => (kind === 'request' ? f('istekGeldi', { ad: name }) : t(kind === 'invite' ? 'davetEtti' : 'kabulEtti', { ad: name }))
}

/** Zil ve sağdan kayan bildirim paneli. Sayı simgenin içinde yazar, ekran okuyucu onu düğmenin adından okur. */
export function AlertBell({ alerts, seen, onOpenFriends, ...actions }: Props) {
  const t = useText(bildirim)
  const textOf = useAlertText()
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [opening, setOpening] = useState<Opening | null>(null)
  const fresh = alerts.filter(alert => alert.fresh)
  // Gelen daveti ekrandaki davet kutusu duyurur.
  const newest = fresh.filter(({ kind }) => kind !== 'invite').toSorted((a, b) => b.at.localeCompare(a.at))[0]
  const count = fresh.length
  const unseen = fresh.some(({ kind }) => kind === 'accepted')

  // Panel açıkken gelen haber de görülmüştür.
  const markSeen = useEffectEvent(seen)
  useEffect(() => { if (open && unseen) markSeen() }, [open, unseen])

  function show() {
    setOpening(openingOf(alerts))
    setOpen(true)
    dialog.current?.showModal()
  }

  return (
    <>
      <IconButton label={count > 0 ? t('ac', { sayi: count }) : t('baslik')} onClick={show}>
        <svg className={styles.icon} viewBox="0 0 44 44" aria-hidden="true">
          {/* Sayı değişince anahtar da değişir, zil yeniden sallanır. */}
          <g key={`zil-${count}`} className={styles.bell} data-yeni={count > 0}>
            <path d="M22 13a7 7 0 0 0-7 7c0 6-2.5 7.5-2.5 9.5h19c0-2-2.5-3.5-2.5-9.5a7 7 0 0 0-7-7zm0 0v-2.5" />
            <path d="M19.3 33a2.8 2.8 0 0 0 5.4 0" />
          </g>
          {count > 0 && (
            <g key={`sayi-${count}`} className={styles.count}>
              <circle cx="32.5" cy="11.5" r="9" />
              <text x="32.5" y="11.5" dy=".36em">{count > 9 ? '9+' : count}</text>
            </g>
          )}
        </svg>
      </IconButton>
      <Spoken live>{newest && textOf(newest)}</Spoken>
      <Sheet side ref={dialog} title={t('baslik')} onClose={() => setOpen(false)}>
        {opening && <AlertList {...actions} alerts={alerts} opening={opening} onOpenFriends={() => {
          void closeSheet(dialog.current!)
          onOpenFriends()
        }} />}
      </Sheet>
    </>
  )
}

type Done = Alert | 'silindi' | 'reddedildi'

function AlertList({ alerts, opening, accept, remove, answerInvite, onOpen, onOpenFriends }: Omit<Props, 'seen'> & { opening: Opening }) {
  const t = useText(bildirim)
  const f = useText(arkadas)
  const textOf = useAlertText()
  const failureText = useFailureText()
  const { locale } = useLocale()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [note, setNote] = useState<Done | null>(null)
  const status = useRef<HTMLParagraphElement>(null)

  /** Düğme satırıyla birlikte kaybolur, odak sonucu söyleyen yazıya geçer. */
  async function change(work: Promise<Failure | null>, done: Done | null) {
    setBusy(true)
    setNote(null)
    setFailure(null)
    const failed = await work
    setBusy(false)
    setFailure(failed)
    if (!failed) setNote(done)
    status.current?.focus()
  }

  return (
    <>
      <p ref={status} role="status" tabIndex={-1} className={failure ? styles.failure : styles.note}>
        {failure ? failureText(failure) : note === 'silindi' ? f('silindi') : note === 'reddedildi' ? t('reddedildi') : note && f('artikArkadas', { ad: note.name })}
      </p>
      {alerts.length === 0 ? <p className={styles.note}>{t('bos')}</p> : (
        <ul className={styles.list}>
          {alerts.map(alert => (
            <li key={alert.id} className={styles.row}>
              <Avatar id={alert.avatar} name="" size={40} frame={alert.frame} />
              <RowOpener name={alert.name} onOpen={() => onOpen(alert)} />
              <div className={styles.text}>
                <p>{textOf(alert)}</p>
                <p className={styles.when}>
                  {alert.kind === 'accepted' && (alert.fresh || opening.fresh.has(alert.id)) && <b>{t('yeni')}</b>}
                  <time dateTime={alert.at}>{ago(alert.at, opening.at, locale)}</time>
                </p>
                {alert.kind === 'invite' && (
                  <div className={styles.actions}>
                    <RowButton strong name={alert.name} busy={busy} onClick={() => change(answerInvite(alert.id, true), null)}>{t('oyna')}</RowButton>
                    <RowButton name={alert.name} busy={busy} onClick={() => change(answerInvite(alert.id, false), 'reddedildi')}>{t('reddet')}</RowButton>
                  </div>
                )}
                {alert.kind === 'request' && (
                  <div className={styles.actions}>
                    <RowButton strong name={alert.name} busy={busy} onClick={() => change(accept(alert.id), alert)}>{f('kabul')}</RowButton>
                    <RowButton name={alert.name} busy={busy} onClick={() => change(remove(alert.id), 'silindi')}>{f('sil')}</RowButton>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button tone="ikincil" onClick={onOpenFriends}>{t('arkadaslar')}</Button>
    </>
  )
}
