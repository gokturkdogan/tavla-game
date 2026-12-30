'use client'

import { sound, type Effect } from '@/audio/sound'
import { Button } from '@/ui/button'
import { SettingsMenu } from '@/ui/settings/settings-menu'
import { useSoundReady } from '@/ui/use-sound'
import styles from './page.module.css'

const effects: Record<Effect, string> = {
  zar: 'Zar', pul: 'Pul', kir: 'Kırma', cep: 'Toplama', sira: 'Sıra', kabul: 'Kabul', eslesme: 'Eşleşme', kazanma: 'Kazanma', kayip: 'Kayıp',
  ikram: 'İkram', altin: 'Altın', puan: 'Puan', balon: 'Balon', sandik: 'Sandık',
}

/** Yalnız geliştirmede açılan ses listesi, kulakla onay içindir. */
export default function SoundPreview() {
  useSoundReady()
  return (
    <main className={styles.page}>
      <header>
        <h1>Sesler</h1>
        <SettingsMenu />
      </header>
      {Object.entries(effects).map(([name, label]) => (
        <Button key={name} tone="ikincil" onClick={() => sound().play(name as Effect)}>{label}</Button>
      ))}
    </main>
  )
}
