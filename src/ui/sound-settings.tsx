'use client'

import type { Ref } from 'react'
import { sound } from '@/audio/sound'
import { ortak } from '@/i18n/messages/ortak'
import { useLocale, useText } from './locale-provider'
import { Sheet } from './sheet'
import styles from './sound-settings.module.css'
import { useSoundSettings } from './use-sound'

const channels = [['master', 'genelSes'], ['effects', 'efektSesi'], ['ambience', 'ortamSesi']] as const

/** Maç menüsünden açılan ses kutusu. */
export function SoundSheet({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const t = useText(ortak)
  return <Sheet ref={ref} title={t('sesAyarlari')}><SoundSettings /></Sheet>
}

export function SoundSettings() {
  const t = useText(ortak)
  const { locale } = useLocale()
  const settings = useSoundSettings()
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  return (
    <>
      <label className={styles.mute}>
        <span>{t('seslerAcik')}</span>
        <input
          type="checkbox"
          role="switch"
          checked={!settings.muted}
          onChange={event => {
            sound().change({ muted: !event.target.checked })
            sound().play('pul')
          }}
        />
      </label>
      {channels.map(([channel, name]) => (
        <label key={channel} className={styles.level}>
          <span>{t(name)}</span>
          <span className={styles.value} aria-hidden="true">{percent.format(settings[channel])}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={settings.muted}
            value={Math.round(settings[channel] * 100)}
            aria-valuetext={percent.format(settings[channel])}
            onChange={event => sound().change({ [channel]: Number(event.target.value) / 100 })}
            // Bırakınca örnek ses, yeni düzey hemen duyulur.
            onPointerUp={() => { if (channel !== 'ambience') sound().play('pul') }}
          />
        </label>
      ))}
    </>
  )
}
