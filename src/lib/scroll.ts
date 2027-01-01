import { useEffect, useRef } from 'react'

/** Runs `paint` with the scroll position, at most once a frame, without re-rendering React. */
export function useScroll(paint: (y: number, progress: number, room: number) => void) {
  const latest = useRef(paint)
  latest.current = paint
  useEffect(() => {
    let frame = 0
    const run = () => { frame = 0; const room = document.documentElement.scrollHeight - innerHeight; latest.current(scrollY, room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0, room) }
    const ask = () => { frame ||= requestAnimationFrame(run) }
    const size = new ResizeObserver(ask)
    size.observe(document.body)
    addEventListener('scroll', ask, { passive: true })
    addEventListener('resize', ask)
    ask()
    return () => { cancelAnimationFrame(frame); size.disconnect(); removeEventListener('scroll', ask); removeEventListener('resize', ask) }
  }, [])
}
export const motionOff = () => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches

/** A few beads fly from something just finished. */
export function burst(from: Element) {
  if (motionOff()) return
  const r = from.getBoundingClientRect()
  for (let i = 0; i < 12; i++) {
    const bead = document.createElement('i')
    bead.className = 'bead-burst'
    bead.style.cssText = `left:${r.x + r.width / 2}px;top:${r.y + r.height / 2}px;background:var(--${['glow', 'accent', 'wins'][i % 3]})`
    document.body.append(bead)
    const a = (i / 12) * Math.PI * 2, far = 44 + (i % 3) * 20
    bead.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far}px) scale(.9)`, offset: 0.55 }, { transform: `translate(${Math.cos(a) * far * 1.1}px,${Math.sin(a) * far + 46}px) scale(0)` }], { duration: 750, easing: 'cubic-bezier(.2,.8,.4,1)' }).onfinish = () => bead.remove()
  }
}
