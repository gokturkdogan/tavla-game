import { useEffect, useState, type RefObject } from 'react'

/** Öğe ekranın üst kenarından çıktıysa doğrudur. Henüz aşağıda duran öğe sayılmaz. */
export function usePassed(ref: RefObject<HTMLElement | null>): boolean {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(entries => {
      const { isIntersecting, boundingClientRect } = entries.at(-1)!
      setPassed(!isIntersecting && boundingClientRect.top < 0)
    })
    watch.observe(ref.current!)
    return () => watch.disconnect()
  }, [ref])
  return passed
}
