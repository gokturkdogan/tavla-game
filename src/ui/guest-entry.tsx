'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { send } from './api'
import { setLoginProgress } from './login-progress'
import { LoginScreen } from './login-screen'

/** Oturumu olmayan ziyaretçinin gördüğü giriş. Başarıda sayfa sunucudan yenilenir ve sıradaki ekran gelir. */
export function GuestEntry() {
  const router = useRouter()
  const signedIn = useRef(false)
  // Adres, sıradaki ekran gelince silinir. Daha erken silinirse arada e-posta adımı görünür.
  useEffect(() => () => { if (signedIn.current) setLoginProgress(null) }, [])
  return (
    <LoginScreen
      requestCode={eposta => send('POST', '/api/giris/kod', { eposta })}
      signIn={(eposta, kod) => send('POST', '/api/giris', { eposta, kod })}
      onSignedIn={() => {
        signedIn.current = true
        router.refresh()
      }}
    />
  )
}
