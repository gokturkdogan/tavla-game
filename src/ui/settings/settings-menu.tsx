'use client'

import { useRef, useState } from 'react'
import type { AvatarId } from '@/avatars'
import { ortak } from '@/i18n/messages/ortak'
import { profil } from '@/i18n/messages/profil'
import { IconButton } from '../icon-button'
import { useText } from '../locale-provider'
import { ProfileForm, type ProfileActions } from '../profile-form'
import { closeSheet, Sheet } from '../sheet'
import { SoundSettings } from '../sound-settings'
import { useSoundReady } from '../use-sound'
import { LanguageSwitch } from './language-switch'
import styles from './settings.module.css'

/** Üyenin panelde değiştirdiği ad ve avatar. */
export type Account = ProfileActions & { player: { readonly name: string; readonly avatar: AvatarId }; avatars: readonly AvatarId[] }

/** Üst çubuktaki tek ayar düğmesi ve sağdan kayan paneli: dil, ses, üyede ayrıca profil ve çıkış. */
export function SettingsMenu({ account }: { account?: Account }) {
  const t = useText(ortak)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton
        label={t('ayarlar')}
        onClick={() => {
          setOpen(true)
          dialog.current?.showModal()
        }}
      >
        <svg className={styles.gear} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10.37 5.19L10.58 2.51L13.42 2.51L13.63 5.19L15.66 6.03L17.71 4.28L19.72 6.29L17.97 8.34L18.81 10.37L21.49 10.58L21.49 13.42L18.81 13.63L17.97 15.66L19.72 17.71L17.71 19.72L15.66 17.97L13.63 18.81L13.42 21.49L10.58 21.49L10.37 18.81L8.34 17.97L6.29 19.72L4.28 17.71L6.03 15.66L5.19 13.63L2.51 13.42L2.51 10.58L5.19 10.37L6.03 8.34L4.28 6.29L6.29 4.28L8.34 6.03z" />
          <circle cx="12" cy="12" r="3.1" />
        </svg>
      </IconButton>
      <Sheet side ref={dialog} title={t('ayarlar')} onClose={() => setOpen(false)}>
        {open && <Settings account={account} onSaved={() => void closeSheet(dialog.current!)} />}
      </Sheet>
    </>
  )
}

function Settings({ account, onSaved }: { account: Account | undefined; onSaved: () => void }) {
  const t = useText(ortak)
  const p = useText(profil)
  useSoundReady()
  return (
    <div className={styles.settings}>
      <section>
        <h3>{t('dil')}</h3>
        <LanguageSwitch />
      </section>
      <section>
        <h3>{t('ses')}</h3>
        <SoundSettings />
      </section>
      {account && (
        <section>
          <h3>{p('duzenleBaslik')}</h3>
          <p>{p('kurAciklama')}</p>
          <ProfileForm
            initial={account.player}
            avatars={account.avatars}
            submitText={p('kaydet')}
            save={async profile => {
              const failed = await account.save(profile)
              if (!failed) onSaved()
              return failed
            }}
            signOut={account.signOut}
          />
        </section>
      )}
    </div>
  )
}
