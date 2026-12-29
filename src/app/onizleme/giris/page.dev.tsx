'use client'

import { useState } from 'react'
import { LoginScreen } from '@/ui/login-screen'

const wait = () => new Promise(resolve => setTimeout(resolve, 300))

/** Yalnız geliştirmede açılan giriş yerleşimi. Sunucuya gitmez, geçerli kod 123456, geçerli şifre `sedef-masa` değeridir. */
export default function LoginPreview() {
  const [signedIn, setSignedIn] = useState(false)
  if (signedIn) return <p role="status">Giriş tamam</p>
  return (
    <LoginScreen
      requestCode={async () => { await wait(); return null }}
      signIn={async (_, password) => { await wait(); return password === 'sedef-masa' ? null : { key: 'girisYanlis' } }}
      register={async (_, code) => { await wait(); return code === '123456' ? null : { key: 'kodYanlis' } }}
      onSignedIn={() => setSignedIn(true)}
    />
  )
}
