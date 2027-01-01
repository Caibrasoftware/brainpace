import { useRef } from 'react'
import { Heart } from 'lucide-react'
import { useApp } from '../app-state'
import { longDay } from '../lib/dates'
import { motionOff, useScroll } from '../lib/scroll'
import { Capacity } from './Capacity'

function greeting(style: 'sweet' | 'name' | 'plain', name: string) {
  const h = new Date().getHours()
  const part = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return style === 'sweet' ? 'Hey, gorgeous!' : style === 'name' && name ? `${part}, ${name}` : part
}

export function Banner() {
  const { settings: s, day } = useApp()
  return (
    <section className="banner" aria-label="Welcome">
      <div className="banner-text">
        <p className="chip-date">{longDay(day)}</p>
        <h1>{greeting(s.greeting, s.name)}{s.greeting === 'sweet' && <Heart className="heart" aria-hidden />}</h1>
        <p>{s.mode === 'rpg' ? 'A little camp for everything in your pack.' : 'A little space for everything on your mind.'}</p>
        <Capacity />
      </div>
      {!s.quiet && !s.highContrast && <Nook />}
    </section>
  )
}

/** An original window-seat scene. The sky follows the time of day, and the sun or moon drifts as the page scrolls. */
function Nook() {
  const sky = useRef<SVGGElement>(null)
  const h = new Date().getHours()
  const night = h < 6 || h >= 20, dusk = !night && (h < 8 || h >= 17)
  useScroll((y) => { if (sky.current) sky.current.style.transform = motionOff() ? '' : `translate(${(y * -0.05).toFixed(1)}px, ${(y * 0.14).toFixed(1)}px)` })
  const [top, low] = night ? ['#38336b', '#6d5f9c'] : dusk ? ['#e9b9a8', '#f4dcc0'] : ['#bcd3ee', '#eef3fa']
  return (
    <svg className="nook" viewBox="0 0 420 230" preserveAspectRatio="xMaxYMax slice" aria-hidden>
      <defs><linearGradient id="nook-sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor={top} /><stop offset="1" stopColor={low} /></linearGradient>
        <clipPath id="nook-pane"><path d="M120 178V92a72 72 0 0 1 144 0v86Z" /></clipPath></defs>
      <path d="M106 190V92a86 86 0 0 1 172 0v98Z" fill="var(--panel)" opacity=".95" />
      <g clipPath="url(#nook-pane)">
        <rect x="110" y="10" width="170" height="180" fill="url(#nook-sky)" />
        <g ref={sky}><circle cx="212" cy="72" r="23" fill={night ? '#f6efd6' : '#f5b95d'} />{night && <circle cx="221" cy="65" r="19" fill={top} />}</g>
        {night && [[140, 60], [158, 88], [246, 104], [180, 42], [238, 48]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.8" fill="#fff" />)}
        <path d="M110 146q34-32 72-8t98-16v70H110Z" fill="var(--accent)" opacity=".35" /><path d="M110 164q46-26 86-4t90-8v40H110Z" fill="var(--accent)" opacity=".55" />
      </g>
      <path d="M192 20v160M120 100h144" stroke="var(--panel)" strokeWidth="7" />
      <path d="M0 190H420V230H0Z" fill="color-mix(in srgb, var(--accent) 24%, var(--panel))" /><path d="M0 190H420" stroke="color-mix(in srgb, var(--accent) 45%, var(--panel))" strokeWidth="3" />
      {/* Books */}
      <path d="M44 196h104l10 12H52Z" fill="#54669c" /><path d="M52 208h106v9H52Z" fill="#f7f1e3" /><path d="M44 196l8 12v11h108v-3H56l-4-8Z" fill="#3f4f82" />
      <path d="M62 180h84l8 10H70Z" fill="#d18f74" /><path d="M70 190h84v7H70Z" fill="#f7f1e3" /><path d="M62 180l8 10v8h86v-3H74l-4-5Z" fill="#b2725a" />
      {/* Mug */}
      <path d="M288 168h-8a13 13 0 0 0 0 27h10" fill="none" stroke="#d79ba3" strokeWidth="7" /><path d="M286 160h46v32q0 16-16 16h-14q-16 0-16-16Z" fill="#e0a9b0" /><ellipse cx="309" cy="160" rx="23" ry="6" fill="#6f4a41" />
      <path className="steam" d="M301 148q-7-9 0-18t0-18M316 148q-7-9 0-18t0-18" fill="none" stroke="var(--panel)" strokeWidth="4" strokeLinecap="round" opacity=".85" />
      {/* Plant */}
      <path d="M372 172q-4-60 6-104M374 130q-24-4-30-30 26 2 30 30M376 110q24-6 28-32-26 6-28 32M373 152q-26 0-36-22 28-4 36 22M376 142q22-2 32-22-26-2-32 22M378 88q-18-12-16-34 18 12 16 34" fill="#5f8a6c" stroke="#47705a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M352 170h46q8 24-6 42h-34q-14-18-6-42Z" fill="#efe2d3" /><path d="M350 170h50" stroke="#d9c6b2" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}
