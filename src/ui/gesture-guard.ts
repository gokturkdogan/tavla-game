/** CSS'in durduramadığı yakınlaştırmalar: Safari'nin iki parmak hareketi ve dizüstü dokunmatik yüzeyi. Klavye ve tarayıcı menüsüyle büyütme açık kalır. */
export function guardGestures(): () => void {
  const stop = (event: Event) => event.preventDefault()
  const wheel = (event: WheelEvent) => { if (event.ctrlKey) event.preventDefault() }
  document.addEventListener('gesturestart', stop)
  document.addEventListener('wheel', wheel, { passive: false })
  return () => {
    document.removeEventListener('gesturestart', stop)
    document.removeEventListener('wheel', wheel)
  }
}
