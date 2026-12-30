'use client'

import { useState } from 'react'
import { invitesOf, type Alert } from '@/friends'
import { bildirim } from '@/i18n/messages/bildirim'
import { ortak } from '@/i18n/messages/ortak'
import { useFailureText, type Failure } from '../api'
import { Avatar } from '../avatar'
import { useText } from '../locale-provider'
import { RowButton } from '../row-button'
import styles from './invite-banner.module.css'

/** Davet kabul edilince maça geçilir, reddedilince satırı kalkar. */
export type AnswerInvite = (id: string, accept: boolean) => Promise<Failure | null>

/** Gelen maç daveti. Zil açılmadan yanıtlanır, süresi dolunca kendiliğinden kalkar. Birkaç davetten en yenisi görünür, hepsi zildedir. */
export function InviteBanner({ alerts, answer }: { alerts: readonly Alert[]; answer: AnswerInvite }) {
  const t = useText(bildirim)
  const o = useText(ortak)
  const failureText = useFailureText()
  const [busy, setBusy] = useState(false)
  /** Hata, daveti listeden düşse de okunana kadar durur. Yeni davet onun yerine geçer. */
  const [refused, setRefused] = useState<{ id: string; failure: Failure } | null>(null)
  const invite = invitesOf(alerts)[0]
  const failure = refused && (!invite || invite.id === refused.id) ? refused.failure : null
  if (!invite && !failure) return null

  async function reply(id: string, accept: boolean) {
    setBusy(true)
    setRefused(null)
    const failed = await answer(id, accept)
    setBusy(false)
    if (failed) setRefused({ id, failure: failed })
  }

  return (
    <aside className={styles.banner} aria-label={t('davet')}>
      {invite && <Avatar id={invite.avatar} name="" size={40} frame={invite.frame} />}
      <p role="alert" data-hata={failure !== null}>{failure ? failureText(failure) : t('davetEtti', { ad: invite!.name })}</p>
      <div className={styles.actions}>
        {invite ? (
          <>
            <RowButton strong name={invite.name} busy={busy} onClick={() => reply(invite.id, true)}>{t('oyna')}</RowButton>
            <RowButton name={invite.name} busy={busy} onClick={() => reply(invite.id, false)}>{t('reddet')}</RowButton>
          </>
        ) : <RowButton name={t('davet')} busy={false} onClick={() => setRefused(null)}>{o('kapat')}</RowButton>}
      </div>
    </aside>
  )
}
