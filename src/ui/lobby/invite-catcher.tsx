'use client'

import { useEffect } from 'react'
import { parseCode } from '@/room-code'
import { inviteCode } from './stores'

/**
 * Davet bağlantısındaki kodu sekmeye alır ve adresten siler. Giriş kapısının dışında çalışır, böylece kod oturum
 * açılırken kaybolmaz ve geçmişte, ekran görüntüsünde veya paylaşılan adreste kalmaz.
 */
export function InviteCatcher() {
  useEffect(() => {
    const take = () => {
      const { hash, pathname } = window.location
      if (!hash) return
      const code = parseCode(hash.slice(1))
      if (code) inviteCode.write(code)
      window.history.replaceState(null, '', pathname)
    }
    // Next adres takibini ilk çizimden sonra kurar. Ondan önce silinirse sayfa yenilenince kod adrese geri yazılır.
    const timer = setTimeout(take)
    window.addEventListener('hashchange', take)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('hashchange', take)
    }
  }, [])
  return null
}
