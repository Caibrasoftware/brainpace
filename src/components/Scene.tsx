import { useMemo, useRef, useState } from 'react'
import { useApp } from '../app-state'
import { motionOff, useScroll } from '../lib/scroll'
import { Hero } from './sprites'

const ridge = (base: number, swing: number, wave: number, shift: number, trees = false) => {
  const y = (x: number) => base - swing * Math.sin(x / wave + shift) - swing * 0.45 * Math.sin(x / (wave * 0.43) + shift * 2)
  let d = `M0 1400L0 ${y(0).toFixed(0)}`
  for (let x = 12; x <= 2000; x += 12) {
    d += `L${x} ${y(x).toFixed(0)}`
    // Pines grow in clumps along the nearest ridge.
    if (trees && x % 60 === 0 && Math.sin(x / 130 + shift) > -0.2) { const h = 46 + 22 * Math.sin(x), t = y(x); d += `l-13 0l13 ${-h.toFixed(0)}l13 ${h.toFixed(0)}L${x} ${t.toFixed(0)}` }
  }
  return d + 'L2000 1400Z'
}
const LAYERS = [
  { rise: 70, drift: -40, base: 250, swing: 46, wave: 190, shift: 0.6 },
  { rise: 130, drift: 70, base: 330, swing: 38, wave: 150, shift: 2.4 },
  { rise: 200, drift: -110, base: 420, swing: 30, wave: 210, shift: 4.1 },
]

/**
 * The land behind every page. Scrolling walks into it: nearer hills rise faster, and the sun (or moon) crosses the sky.
 * Its colours are mixes of tokens whose contrast is tested, so text stays readable on top.
 */
export function Scene() {
  const { settings: s } = useApp()
  const rpg = s.mode === 'rpg'
  const box = useRef<HTMLDivElement>(null)
  const ridges = useMemo(() => LAYERS.map((l, i) => ridge(l.base, l.swing, l.wave, l.shift, rpg && i === 2)), [rpg])
  useScroll((y, p) => {
    const el = box.current
    if (!el) return
    const still = motionOff()
    el.querySelectorAll<SVGElement>('[data-layer]').forEach((g, i) => { const l = LAYERS[i]; g.style.transform = still ? '' : `translate3d(${(l.drift * p).toFixed(1)}px,${(-l.rise * p).toFixed(1)}px,0)` })
    const orb = el.querySelector<HTMLElement>('.orb')
    if (orb) orb.style.transform = still ? '' : `translate3d(${(-p * innerWidth * 0.55).toFixed(1)}px,${(-Math.sin(p * Math.PI) * innerHeight * 0.16).toFixed(1)}px,0)`
    el.querySelectorAll<HTMLElement>('.cloud').forEach((c, i) => { c.style.transform = still ? '' : `translate3d(${(y * (i % 2 ? -0.12 : 0.18)).toFixed(1)}px,0,0)` })
  })
  if (s.quiet || s.highContrast) return null
  return (
    <div className="scene" ref={box} aria-hidden>
      {rpg && <div className="orb" />}
      {rpg && [[8, 16], [46, 9], [74, 24]].map(([x, y], i) => <svg key={i} className="cloud" viewBox="0 0 120 50" style={{ left: `${x}%`, top: `${y}%` }}><path d="M18 46Q0 44 4 30 8 18 24 22 30 2 52 6 70 8 74 22 92 14 102 26 120 32 106 46Z" /></svg>)}
      <svg className="hills" viewBox="0 0 2000 620" preserveAspectRatio="xMidYMax slice">
        {ridges.map((d, i) => <g key={i} data-layer className={`hill-${i}`}><path d={d} />{rpg && i === 1 && <path d="M1290 340V232h14v12h12v-12h14v12h12v-12h14v34h34v-70h-6l26-46 26 46h-6v70h34v-34h14v12h12v-12h14v12h12v-12h14v130Z" />}</g>)}
      </svg>
    </div>
  )
}

/** A winding trail that fills in as the page scrolls: down the side on a computer, along the header on a phone. */
export function Trail({ flat }: { flat?: boolean }) {
  const { settings: s } = useApp()
  const svg = useRef<SVGSVGElement>(null), walked = useRef<SVGPathElement>(null), bead = useRef<HTMLSpanElement>(null)
  const [length, setLength] = useState(0)
  useScroll((_, p, room) => {
    const box = svg.current?.parentElement
    if (!box || !walked.current) return
    const size = flat ? box.clientWidth : box.clientHeight
    if (size !== length) { setLength(size); return }
    box.style.visibility = room > 40 ? '' : 'hidden'
    const total = walked.current.getTotalLength()
    walked.current.style.strokeDasharray = `${total}`
    walked.current.style.strokeDashoffset = `${total * (1 - p)}`
    const at = walked.current.getPointAtLength(total * p)
    bead.current!.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`
  })
  const d = useMemo(() => {
    let out = ''
    const start = flat ? 14 : 40
    for (let i = start; i <= length - 16; i += 5) { const off = 12 + (flat ? 5 : 9) * Math.sin(i / (flat ? 26 : 38)); out += `${out ? 'L' : 'M'}${flat ? `${i} ${off.toFixed(1)}` : `${off.toFixed(1)} ${i}`}` }
    return out || 'M0 0'
  }, [length, flat])
  if (s.quiet) return null
  return <div className={flat ? 'trail-line flat' : 'trail-line'} aria-hidden>
    <svg ref={svg}><path d={d} className="ahead" /><path d={d} className="walked" ref={walked} /></svg>
    <span ref={bead}>{s.mode === 'rpg' ? <Hero kind={s.hero} /> : <i />}</span>
  </div>
}
