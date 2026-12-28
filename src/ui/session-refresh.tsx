'use client'

import { useEffect } from 'react'
import { send } from './api'

/** Sunucu istediğinde bir kez çizilir. Oturumu uzatır, seçili dili profile yazar. Başarısızlığı sonraki açılış telafi eder. */
export function SessionRefresh() {
  useEffect(() => { void send('POST', '/api/oturum') }, [])
  return null
}
