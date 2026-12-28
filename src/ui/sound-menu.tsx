'use client'

import { useRef } from 'react'
import { sound } from '@/audio/sound'
import { ortak } from '@/i18n/messages/ortak'
import { Button } from './button'
import { useLocale, useText } from './locale-provider'
import styles from './sound-menu.module.css'
import { useSoundSettings } from './use-sound'

const channels = [['master', 'genelSes'], ['effects', 'efektSesi'], ['ambience', 'ortamSesi']] as const

/** Ses düğmesi ve ayarları. Simge kapalıyken çizgiyle de ayrılır, yalnız renge dayanmaz. */
export function SoundMenu() {
  const t = useText(ortak)
  const { locale } = useLocale()
  const settings = useSoundSettings()
  const dialog = useRef<HTMLDialogElement>(null)
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  const silent = settings.muted || settings.master === 0
  return (
    <>
      <button type="button" className={styles.open} aria-label={t('sesAyarlari')} data-sessiz={silent} onClick={() => dialog.current?.showModal()}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className={styles.body} d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5z" />
          {silent ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.5 4.5 0 0 1 0 6m2.7-8.7a8.3 8.3 0 0 1 0 11.4" />}
        </svg>
      </button>
      <dialog
        ref={dialog}
        className={styles.sheet}
        aria-label={t('sesAyarlari')}
        // Boş zemine dokunmak kapatır. İçerik kendi kutusunda durur, zemin yalnız dialog öğesidir.
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      >
        <form method="dialog" className={styles.form}>
          <h2>{t('sesAyarlari')}</h2>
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
          <Button tone="ikincil" type="submit">{t('kapat')}</Button>
        </form>
      </dialog>
    </>
  )
}
