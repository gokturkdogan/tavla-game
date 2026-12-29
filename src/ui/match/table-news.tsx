'use client'

import { useEffect, useEffectEvent } from 'react'
import type { Color } from '@/game'
import { odul } from '@/i18n/messages/odul'
import { shopNames } from '@/i18n/shop-names'
import type { Treat } from '@/play/match-view'
import type { Gain } from '@/play/rewards'
import { useLocale, useText } from '../locale-provider'
import styles from './table-news.module.css'

/** Masada az önce olan: bir olayın kazandırdıkları veya konan ikram. */
export type News = { readonly gains: readonly Gain[] } | { readonly treat: Treat }

const SHOWN_MS = 3_600

/** Haberin yazısı. 3D gösterimi göremeyen veya hareketi azaltan oyuncu da ne kazanıldığını okur. */
export function TableNews({ news, viewer, onDone }: { news: News | null; viewer: Color; onDone: (news: News) => void }) {
  const t = useText(odul)
  const { locale } = useLocale()
  const done = useEffectEvent(() => { if (news) onDone(news) })
  useEffect(() => {
    if (!news) return
    const timer = setTimeout(done, SHOWN_MS)
    return () => clearTimeout(timer)
  }, [news])

  const text = () => {
    if (!news) return ''
    if ('treat' in news) {
      const { seat, gift, item } = news.treat
      const key = seat === viewer ? (gift ? 'ikramHediye' : 'ikramGeldi') : gift ? 'ikramGonderdin' : 'ikramRakip'
      return t(key, { ad: shopNames[locale][item] })
    }
    const list = news.gains.map(({ kind, points, gold }) => `${t(kind)} +${points}${gold > 0 ? ` · ${t('altin', { sayi: gold })}` : ''}`).join(' · ')
    return news.gains[0]?.player === viewer ? list : t('rakipKazandi', { liste: list })
  }
  // Sıra bilgisi masanın `status` bölgesidir, haber onun yerine geçmesin diye ayrı bir canlı bölgedir.
  return <div className={styles.news} aria-live="polite" aria-atomic="true" data-acik={news !== null}>{text()}</div>
}
