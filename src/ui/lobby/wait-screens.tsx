'use client'

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { davet } from '@/i18n/messages/davet'
import { lobi } from '@/i18n/messages/lobi'
import type { Player } from '@/play/match-view'
import { formatCode } from '@/room-code'
import type { Failure } from '../api'
import { Button } from '../button'
import { useText } from '../locale-provider'
import { Screen } from '../screen'
import { useSoundReady } from '../use-sound'
import styles from './lobby.module.css'
import { copyText } from './copy-text'
import { StatusText } from './status-text'
import { useRunning } from './use-running'

/** Maç kuruldu, masa sayfası yükleniyor. */
export function OpeningScreen() {
  const t = useText(lobi)
  return <Screen title={t('bulundu')} text={<span role="status">{t('aciliyor')}</span>} />
}

type Waiting = { failure?: Failure | null; busy?: boolean; banner?: ReactNode; onCancel: () => void }

export function QueueScreen({ waitedMs, failure = null, busy = false, banner, onCancel }: Waiting & { waitedMs: number }) {
  const t = useText(lobi)
  const elapsed = useRunning(waitedMs, 1)
  useSoundReady()
  return (
    <Screen title={t('araniyor')} text={<StatusText failure={failure}>{t('aramaMetin')}</StatusText>} banner={banner}>
      <p role="timer" className={styles.timer}>{t('gecenSure', { sure: elapsed })}</p>
      <Button tone="ikincil" disabled={busy} onClick={onCancel}>{t('vazgec')}</Button>
    </Screen>
  )
}

/** Çağrılan oyuncunun yanıtı bekleniyor. Ret ve süre sonu aynı sözle bildirilir, nedeni söylenmez. */
export function InvitedScreen({ guest, remainingMs, failure = null, busy = false, banner, onCancel }: Waiting & { guest: Player; remainingMs: number }) {
  const t = useText(davet)
  const remaining = useRunning(remainingMs, -1)
  useSoundReady()
  return (
    <Screen title={t('beklemeBaslik')} text={<StatusText failure={failure}>{t('beklemeMetin', { ad: guest.name, sure: remaining })}</StatusText>} banner={banner}>
      <Button tone="ikincil" disabled={busy} onClick={onCancel}>{t('vazgec')}</Button>
    </Screen>
  )
}

const never = () => () => {}
const useCanShare = () => useSyncExternalStore(never, () => typeof navigator.share === 'function', () => false)

type RoomProps = Waiting & {
  /** Kod yalnız odayı açan sekmededir. */
  code: string | null
  remainingMs: number
  onRenew: () => void
}

/** Açık davet. Kod okunur, bağlantı paylaşılır veya kopyalanır. Kod bağlantıda `#` sonrasında durur, sunucuya hiç gitmez. */
export function RoomScreen({ code, remainingMs, failure = null, busy = false, banner, onCancel, onRenew }: RoomProps) {
  const t = useText(davet)
  const canShare = useCanShare()
  const remaining = useRunning(remainingMs, -1)
  const [note, setNote] = useState<'kopyalandi' | 'kopyalanamadi' | null>(null)
  useSoundReady()

  const link = () => `${window.location.origin}/davet#${code}`
  const copy = async () => setNote(await copyText(link()) ? 'kopyalandi' : 'kopyalanamadi')
  const share = async () => {
    try {
      await navigator.share({ text: t('paylasMetin', { kod: formatCode(code!) }), url: link() })
    } catch (error) {
      // Oyuncu paylaşımı kapattıysa sorun yoktur. Paylaşım açılamadıysa bağlantı kopyalanır.
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
    }
  }
  const cancel = <Button tone="ikincil" disabled={busy} onClick={onCancel}>{t('vazgec')}</Button>
  return (
    <Screen
      title={t('odaBaslik')}
      text={<StatusText failure={failure}>
        <span role="status">{note && t(note)}</span>
        {!note && (code ? t('odaMetin', { sure: remaining }) : t('kodYok'))}
      </StatusText>}
      banner={banner}
    >
      {code ? (
        <>
          <p className={styles.code}>{formatCode(code)}</p>
          <Button tone="ana" onClick={canShare ? share : copy}>{t(canShare ? 'paylas' : 'kopyala')}</Button>
          {canShare
            ? <div className={styles.pair}><Button tone="ikincil" onClick={copy}>{t('kopyala')}</Button>{cancel}</div>
            : cancel}
        </>
      ) : (
        <>
          <Button tone="ana" disabled={busy} onClick={onRenew}>{t('yeniKod')}</Button>
          {cancel}
        </>
      )}
    </Screen>
  )
}
