import { useEffect, useState, type RefObject } from 'react'

/** Öğe ekranın üst kenarından çıktıysa doğrudur. Henüz aşağıda duran öğe sayılmaz. */
export function usePassed(ref: RefObject<HTMLElement | null>): boolean {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    // Alan aşağı doğru uzatılır. Yoksa ekranın altından üstüne tek hamlede geçen öğe için haber gelmez.
    const watch = new IntersectionObserver(entries => setPassed(!entries.at(-1)!.isIntersecting), { rootMargin: '0px 0px 100000px' })
    watch.observe(ref.current!)
    return () => watch.disconnect()
  }, [ref])
  return passed
}
