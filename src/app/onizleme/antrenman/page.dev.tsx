import { plainSets } from '@/shop'
import { PracticeEntry } from '@/ui/practice/practice-entry'
import { sceneState, scriptedDice } from '../oyun/scenes'

type Search = Promise<Record<string, string | string[] | undefined>>

const player = { name: 'Işıl Щукина', avatar: 'tilki', frame: 'cerceve-neon', effect: 'isim-pembe', ...plainSets } as const

/** Yalnız geliştirmede açılan antrenman, hesapsız. `zar` bilgisayarınkiler de içinde sıradaki zarlar, `sahne` başlangıç konumudur. Örnek: /onizleme/antrenman?sahne=son&zar=61,52 */
export default async function PracticePreview({ searchParams }: { searchParams: Search }) {
  const { zar, sahne } = await searchParams
  return <PracticeEntry player={player} rehearsal={{ start: sceneState(String(sahne ?? 'acilis')), script: scriptedDice(String(zar ?? '')) }} />
}
