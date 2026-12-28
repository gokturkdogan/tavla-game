'use client'

import { LoginScreen } from '@/ui/login-screen'

/** Yalnız geliştirmede açılan giriş yerleşimi. Kod gönderimi faz 09'da bağlanır. */
export default function LoginPreview() {
  return <LoginScreen onSubmit={() => {}} />
}
