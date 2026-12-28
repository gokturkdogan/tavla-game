import { useEffect, useState } from 'react'

/** Sunucunun verdiği süreyi cihazda saymayı sürdürür. Cihaz saatine bakmaz, her yeni yanıtta düzelir. */
export function useRunning(ms: number, direction: 1 | -1): string {
  const [passed, setPassed] = useState({ since: ms, by: 0 })
  useEffect(() => {
    const start = performance.now()
    const timer = setInterval(() => setPassed({ since: ms, by: performance.now() - start }), 250)
    return () => clearInterval(timer)
  }, [ms])
  const seconds = Math.floor(Math.max(0, ms + direction * (passed.since === ms ? passed.by : 0)) / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
