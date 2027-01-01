import { useLayoutEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useApp } from '../app-state'
import type { Item } from '../data/store'

const SWING = { low: 14, steady: 30, plenty: 44 }

/**
 * The day drawn as a winding path: finished things behind, the next thing ringed, the rest ahead.
 * Its swing follows capacity, so a low day is literally a shorter, gentler line.
 */
export function Path({ done, ahead }: { done: Item<'task'>[]; ahead: Item<'task'>[] }) {
  const { level, openTask } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])

  const room = Math.max(3, Math.floor(width / 64))
  const doneShown = done.slice(-Math.max(1, room - ahead.length))
  const stops = [...doneShown.map((t) => ({ t, done: true })), ...ahead.map((t) => ({ t, done: false }))].slice(0, room)
  const next = stops.findIndex((s) => !s.done)
  const swing = SWING[level]
  const gap = width / (stops.length + 1)
  // Labels sit outside the curve, so they need headroom.
  const labels = stops.length > 0 && gap >= 124
  const height = labels ? 72 + swing * 2 + 40 : 40 + swing * 2
  const mid = height / 2
  const y = (x: number) => mid + swing * Math.sin((x / Math.max(gap, 1)) * Math.PI - Math.PI / 2) * Math.min(1, x / (gap || 1), (width - x) / (gap || 1))
  const line = (to: number) => {
    let d = `M0 ${y(0).toFixed(1)}`
    for (let x = 6; x < to; x += 6) d += `L${x} ${y(x).toFixed(1)}`
    return d + `L${to.toFixed(1)} ${y(to).toFixed(1)}`
  }
  const reached = !stops.length ? 0 : next === -1 ? width : gap * (next + 1)

  return (
    <div className="path" ref={box} style={{ height }}>
      {width > 0 && <>
        <svg width={width} height={height} aria-hidden><path d={line(width)} className="ahead" />{reached > 0 && <path d={line(reached)} className="walked" />}</svg>
        <ol aria-label="Today, in order">
          {stops.map(({ t, done: d }, i) => {
            const x = gap * (i + 1)
            return (
              <li key={t.id} style={{ left: x, top: y(x) }}>
                <button type="button" className={d ? 'stop done' : i === next ? 'stop next' : 'stop'} title={t.title} onClick={() => openTask(t.id)}
                  aria-label={`${t.title}, ${d ? 'done' : i === next ? 'next' : 'ahead'}`}>{d && <Check aria-hidden strokeWidth={3.5} />}</button>
                {labels && <span aria-hidden className={y(x) < mid ? 'above' : ''} style={{ width: gap - 12 }}>{t.title}</span>}
              </li>
            )
          })}
        </ol>
      </>}
    </div>
  )
}
