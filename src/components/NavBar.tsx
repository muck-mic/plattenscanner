import { useEffect, useRef } from 'react'
import { ChevronLeft } from './Icons'

interface Props {
  title: string
  backLabel: string
  onBack: () => void
}

/**
 * iOS-style navigation bar for pages deeper in a tab: back button with the previous page's title
 * at the top left, inline title in the middle. Swiping right from the left edge also goes back.
 */
export default function NavBar({ title, backLabel, onBack }: Props) {
  const ref = useRef<HTMLElement>(null)
  const onBackRef = useRef(onBack)
  useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])

  useEffect(() => {
    let start: { x: number; y: number } | null = null
    const visible = () => !!ref.current && ref.current.offsetParent !== null
    const down = (e: TouchEvent) => {
      const t = e.touches[0]
      start = t.clientX < 24 && visible() ? { x: t.clientX, y: t.clientY } : null
    }
    const up = (e: TouchEvent) => {
      if (!start) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = Math.abs(t.clientY - start.y)
      start = null
      if (dx > 80 && dy < 60) onBackRef.current()
    }
    document.addEventListener('touchstart', down, { passive: true })
    document.addEventListener('touchend', up, { passive: true })
    return () => {
      document.removeEventListener('touchstart', down)
      document.removeEventListener('touchend', up)
    }
  }, [])

  return (
    <header className="navbar" ref={ref}>
      <button className="nav-back" onClick={onBack}>
        <ChevronLeft />
        <span>{backLabel}</span>
      </button>
      <h1 className="nav-title">{title}</h1>
      <span aria-hidden="true" />
    </header>
  )
}
