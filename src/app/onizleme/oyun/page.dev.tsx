import type { CheckerSetId } from '@/shop'
import { LocalMatch } from './local-match'
import { sceneState, scriptedDice } from './scenes'

type Search = Promise<Record<string, string | string[] | undefined>>

/** Yalnız geliştirmede açılan, aynı cihazda iki kişilik el. Örnek: /onizleme/oyun?sahne=kirik&zar=31,66&bakis=sira&gecikme=800&pul=pul-neon */
export default async function LocalMatchPage({ searchParams }: { searchParams: Search }) {
  const { sahne, zar, bakis, gecikme, pul } = await searchParams
  const worn = { frame: null, effect: null, checkers: pul as CheckerSetId, dice: null, board: null }
  return (
    <LocalMatch
      start={sceneState(String(sahne ?? 'acilis'))}
      script={scriptedDice(String(zar ?? ''))}
      delay={Math.min(10_000, Number(gecikme) || 0)}
      {...(pul && { players: { A: { name: 'Beyaz', avatar: 'tilki', ...worn }, B: { name: 'Siyah', avatar: 'kaptan', ...worn } }, announce: false })}
      initialSeat={bakis === 'B' || bakis === 'sira' ? bakis : 'A'}
    />
  )
}
