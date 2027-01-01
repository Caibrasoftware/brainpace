import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useApp } from '../app-state'
import type { Item } from '../data/store'
import { along, experience, landmarkFor, layoutMap, regionFor, roadSection, seeded, type Point, type Scenery } from '../lib/quest'
import { thingWord } from '../lib/words'
import { Hero, Landmarks, SCENERY } from './sprites'

const MOST = 12
const d = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`

/**
 * RPG mode's version of Path. The same day and the same order, drawn as a journey from camp to the inn.
 * The land changes with the day of the week. Held-back tasks wait in the mist below.
 */
export function QuestMap({ done, ahead, held }: { done: Item<'task'>[]; ahead: Item<'task'>[]; held: number }) {
  const { day, settings, openTask, tasks, logs, focusLogs } = useApp()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])

  const shown = [...done.slice(-Math.max(1, MOST - ahead.length)).map((t) => ({ t, done: true })), ...ahead.map((t) => ({ t, done: false }))].slice(0, MOST)
  const unseen = ahead.length - shown.filter((s) => !s.done).length
  const region = regionFor(day)
  const { points, height, slot } = useMemo(() => layoutMap(shown.length + 2, width, day), [shown.length, width, day])
  const land = useMemo(() => drawLand(points, width, height, day, region.scenery), [points, width, height, day, region])
  const next = shown.findIndex((s) => !s.done)
  // Camp is stop 0, so quest i is stop i + 1. The hero waits on the road to the next quest, or at the inn.
  const arrived = shown.length > 0 && next === -1
  const sections = points.slice(1).map((_, i) => roadSection(points, i))
  const hero = !shown.length ? { x: points[0]?.x + 30, y: points[0]?.y + 8 } : arrived ? { x: points.at(-1)!.x + 36, y: points.at(-1)!.y + 8 } : along(sections[next], 0.5)
  const road = (from: number, to: number) => sections.slice(from, to).map(([a, b, c, e]) => `M${d(a)}C${d(b)} ${d(c)} ${d(e)}`).join('')
  const walked = arrived ? sections.length : Math.max(0, next)
  const level = experience(tasks, logs, focusLogs)
  const night = settings.realm === 'night'
  const atNight = (colour: string) => (night ? `color-mix(in srgb, ${colour} 26%, #2b4a78)` : colour)
  const labelWidth = Math.min(150, slot - 8)

  return (
    <div className="quest-map">
      <div className="map-head">
        <p>You’re in <b>{region.name}</b></p>
        {settings.showLevel && <p className="level">Level {level.level} {level.title}
          <span className="meter" role="img" aria-label={`${level.into} of ${level.needed} experience to the next level`}><i style={{ width: `${(level.into / level.needed) * 100}%` }} /></span></p>}
      </div>
      <div className="map" ref={box} style={{ height: width ? height : 180 }}>
        {width > 0 && <>
          <svg width={width} height={height} aria-hidden>
            <rect width={width} height={height} fill={night ? '#1a3a66' : '#62a9c2'} />
            <path d={land.waves} fill="none" stroke={night ? '#4f78a8' : '#a5d6e2'} strokeWidth="2" strokeLinecap="round" />
            <path d={land.coast} fill={atNight(region.shade)} stroke="#2c1d12" strokeWidth="2.5" transform="translate(0 5)" />
            <path d={land.coast} fill={atNight(region.land)} stroke={night ? '#7f93b8' : '#f6e7b8'} strokeWidth="5" />
            {land.scenery.map((s, i) => <g key={i} transform={`translate(${s.x} ${s.y})`} stroke="#2c1d12" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" opacity=".85">{SCENERY[s.kind]}</g>)}
            <path d={road(0, sections.length)} className="road-edge" /><path d={road(0, sections.length)} className="road" />
            <path d={road(0, walked)} className="road-walked" />
            {night && <><rect width={width} height={height} fill="#12205a" opacity=".28" />{points.map((p, i) => <circle key={i} cx={p.x} cy={p.y - 18} r="46" fill="#ffd872" opacity=".2" />)}</>}
            <g transform={`translate(${d(points[0])})`}><Landmarks kind="camp" /></g>
            <g transform={`translate(${d(points.at(-1)!)})`}><Landmarks kind="inn" /></g>
          </svg>
          <ol aria-label="Today’s quests, in order">
            {shown.map(({ t, done: isDone }, i) => {
              const p = points[i + 1]
              const state = isDone ? 'complete' : i === next ? 'next quest' : 'ahead'
              return (
                <li key={t.id} style={{ left: p.x, top: p.y }} className={isDone ? 'done' : i === next ? 'next' : ''}>
                  <button type="button" title={t.title} aria-label={`${t.title}, ${t.essential ? 'main quest, ' : ''}${state}`} onClick={() => openTask(t.id)} style={{ width: labelWidth }}>
                    <svg viewBox="-34 -66 68 70" aria-hidden><Landmarks kind={landmarkFor(t.title)} /></svg>
                    <span className={t.essential && !isDone ? 'marker main-quest' : 'marker'} aria-hidden>{isDone ? <Check strokeWidth={4} /> : '?'}</span>
                    <span className="place">{t.title}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <span className="place still" style={{ left: points[0].x, top: points[0].y }} aria-hidden>Camp</span>
          <span className="place still" style={{ left: points.at(-1)!.x, top: points.at(-1)!.y }} aria-hidden>The inn</span>
          <span className="hero-at" style={{ left: hero.x, top: hero.y }} aria-hidden><Hero kind={settings.hero} /></span>
        </>}
      </div>
      {held + unseen > 0 && <p className="mist">{thingWord(held + unseen)} resting in the mist. <a href="#today">See {held + unseen === 1 ? 'it' : 'them'}</a></p>}
    </div>
  )
}

function drawLand(points: Point[], width: number, height: number, seed: string, kinds: Scenery[]) {
  const rand = seeded(seed + 'land')
  // Coast: a wobbly ring just inside the frame.
  const ring: Point[] = []
  const inset = () => 7 + rand() * 11
  const n = Math.max(3, Math.round(width / 110)), m = Math.max(2, Math.round(height / 90))
  for (let i = 0; i < n; i++) ring.push({ x: 24 + (i / n) * (width - 48), y: inset() })
  for (let i = 0; i < m; i++) ring.push({ x: width - inset(), y: 24 + (i / m) * (height - 48) })
  for (let i = 0; i < n; i++) ring.push({ x: width - 24 - (i / n) * (width - 48), y: height - 6 - inset() })
  for (let i = 0; i < m; i++) ring.push({ x: inset(), y: height - 24 - (i / m) * (height - 48) })
  const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const coast = `M${d(mid(ring.at(-1)!, ring[0]))}` + ring.map((p, i) => `Q${d(p)} ${d(mid(p, ring[(i + 1) % ring.length]))}`).join('') + 'Z'

  const road = points.slice(1).flatMap((_, i) => { const s = roadSection(points, i); return Array.from({ length: 13 }, (_, k) => along(s, k / 12)) })
  const scenery: (Point & { kind: Scenery })[] = []
  for (let tries = 0; tries < 400 && scenery.length < (width * height) / 9500; tries++) {
    const x = 42 + rand() * (width - 84), y = 50 + rand() * (height - 78)
    const blocked = points.some((p) => Math.abs(p.x - x) < 74 && y > p.y - 72 && y < p.y + 74) ||
      road.some((p) => Math.abs(p.x - x) < 30 && y > p.y - 12 && y < p.y + 42) ||
      scenery.some((p) => Math.abs(p.x - x) < 40 && Math.abs(p.y - y) < 26)
    if (!blocked) scenery.push({ x: Math.round(x), y: Math.round(y), kind: kinds[Math.floor(rand() * kinds.length)] })
  }
  scenery.sort((a, b) => a.y - b.y)
  const waves = Array.from({ length: Math.round(width / 40) }, () => `M${(rand() * width).toFixed(0)} ${rand() < 0.5 ? 4 : height - 5}q4-4 8 0t8 0`).join('')
  return { coast, scenery, waves }
}
