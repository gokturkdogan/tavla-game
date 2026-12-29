'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { send } from './api'
import { setLoginProgress } from './login-progress'
import { LoginScreen } from './login-screen'
import { justSignedIn, sessionLost } from './session-notes'

/** Oturumu olmayan ziyaretçinin gördüğü giriş. Başarıda sayfa sunucudan yenilenir ve sıradaki ekran gelir. */
export function GuestEntry() {
  const router = useRouter()
  const signedIn = useRef(false)
  // Adres, sıradaki ekran gelince silinir. Daha erken silinirse arada e-posta adımı görünür.
  useEffect(() => () => {
    if (!signedIn.current) return
    setLoginProgress(null)
    sessionLost.write(null)
  }, [])
  return (
    <LoginScreen
      lost={sessionLost.useValue() !== null}
      requestCode={eposta => send('POST', '/api/giris/kod', { eposta })}
      signIn={(eposta, sifre) => send('POST', '/api/giris', { eposta, sifre })}
      register={(eposta, kod, sifre) => send('POST', '/api/kayit', { eposta, kod, sifre })}
      onSignedIn={() => {
        signedIn.current = true
        justSignedIn.write('1')
        router.refresh()
      }}
    />
  )
}
