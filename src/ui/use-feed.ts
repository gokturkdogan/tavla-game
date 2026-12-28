import { useEffect, useEffectEvent, useRef } from 'react'
import { connectAbly } from '@/live/ably'
import { createFeed, type Feed, type FeedOptions } from '@/live/feed'
import type { Topic } from '@/live/notice'

type Options<Answer> = Pick<FeedOptions<Answer>, 'load' | 'apply' | 'isNews' | 'onHealth' | 'everyMs'> & {
  topic: Topic
  /** Sunucuda bildirim sağlayıcısı açık. Kapalıysa ek istek yapılmaz, ek paket inmez. */
  live: boolean
}

/** Ekran açıkken tek akışa abone olur, kapanınca bırakır. İşlevler her zaman son çizimin değerlerini görür. */
export function useFeed<Answer>({ topic, live, load, apply, isNews, onHealth, everyMs }: Options<Answer>): Pick<Feed, 'resync' | 'expect'> {
  const feed = useRef<Feed | null>(null)
  const onLoad = useEffectEvent(load)
  const onApply = useEffectEvent(apply)
  const onNotice = useEffectEvent(isNews)
  const onChange = useEffectEvent(onHealth)
  const startPace = useEffectEvent(() => everyMs)
  const id = topic.type === 'match' ? topic.id : null

  useEffect(() => {
    const created = createFeed<Answer>({
      load: () => onLoad(),
      apply: (answer, resumed) => onApply(answer, resumed),
      isNews: notice => onNotice(notice),
      onHealth: online => onChange(online),
      connect: live ? connectAbly(id === null ? { type: 'place' } : { type: 'match', id }) : null,
      everyMs: startPace(),
    })
    feed.current = created
    created.subscribe()
    return () => {
      created.unsubscribe()
      feed.current = null
    }
  }, [id, live])

  useEffect(() => feed.current?.setPace(everyMs), [everyMs])

  return {
    resync: () => feed.current?.resync(),
    expect: inMs => feed.current?.expect(inMs),
  }
}
