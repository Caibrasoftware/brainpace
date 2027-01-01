import type { Settings } from '../data/types'

/**
 * Design tokens. Styles only ever use these names, so a new theme is one more entry here.
 * tests/themes.test.ts checks the contrast of every pairing that carries text.
 */
export interface Tokens {
  ground: string; panel: string; ink: string; soft: string; line: string
  accent: string; onAccent: string
  /** Finished things: beads on the path, checks. */
  glow: string
  /** One colour per group of information. */
  now: string; routine: string; dump: string; week: string; wins: string
}
export interface Theme { name: string; dark?: boolean; display: string; corner: string; tokens: Tokens }

const fraunces = "'Fraunces Variable', Georgia, serif"
const gabarito = "'Gabarito Variable', system-ui, sans-serif"

export const THEMES: Record<string, Theme> = {
  // The values in the dashboard design guide, with secondary text darkened a little to pass contrast on every tint.
  lavender: { name: 'Lavender', display: fraunces, corner: '20px', tokens: {
    ground: '#f6f3f9', panel: '#fffeff', ink: '#2b2239', soft: '#645c6e', line: '#cfc3de', accent: '#7855a5', onAccent: '#ffffff', glow: '#f2c55c',
    now: '#ede5f7', routine: '#e6efe5', dump: '#f6edcf', week: '#e5e5f7', wins: '#f5e5ec' } },
  blue: { name: 'Calm Blue', display: gabarito, corner: '16px', tokens: {
    ground: '#dcebf5', panel: '#f7fbfe', ink: '#12314a', soft: '#3b5972', line: '#8fb0c8', accent: '#1f6091', onAccent: '#ffffff', glow: '#7fd0c0',
    now: '#b9d8ee', routine: '#c2e6de', dump: '#e9e4c4', week: '#cfd6f0', wins: '#d5e3ea' } },
  botanical: { name: 'Botanical', display: "'Young Serif', Georgia, serif", corner: '6px 26px 6px 26px', tokens: {
    ground: '#dfe8d3', panel: '#f8faf2', ink: '#20331f', soft: '#455940', line: '#97ab8a', accent: '#2f6137', onAccent: '#ffffff', glow: '#efb95a',
    now: '#bfd6ab', routine: '#cfe3da', dump: '#f2dfab', week: '#d3dcc0', wins: '#f0cbb9' } },
  academia: { name: 'Pink Academia', display: "'Young Serif', Georgia, serif", corner: '4px', tokens: {
    ground: '#f6d9de', panel: '#fff7f6', ink: '#4a1526', soft: '#7a4353', line: '#cf98a5', accent: '#8f2746', onAccent: '#ffffff', glow: '#d9a441',
    now: '#efb9c4', routine: '#e3d5c3', dump: '#f9e3c8', week: '#dccbdc', wins: '#f7c9b8' } },
  night: { name: 'Night Sky', dark: true, display: gabarito, corner: '22px', tokens: {
    ground: '#171a3a', panel: '#232750', ink: '#f1efff', soft: '#b9b9e0', line: '#5c62a3', accent: '#b7a8ff', onAccent: '#1a1740', glow: '#ffd978',
    now: '#3a3680', routine: '#1f4a5c', dump: '#55436a', week: '#2b4380', wins: '#5f3560' } },
  retro: { name: 'Retro Computer', display: "'Pixelify Sans Variable', 'Courier New', monospace", corner: '0px', tokens: {
    ground: '#b9c9c6', panel: '#f0ede1', ink: '#16201f', soft: '#3b4a48', line: '#5f7370', accent: '#0a5a5c', onAccent: '#ffffff', glow: '#ff9a5c',
    now: '#8fc7c4', routine: '#d9d3a4', dump: '#f5d76e', week: '#aebfe0', wins: '#eeb6a4' } },
}

const gotisch = "'Grenze Gotisch Variable', Georgia, serif"
/** RPG mode's own two looks. */
export const REALMS: Record<Settings['realm'], Theme> = {
  day: { name: 'Daylight', display: gotisch, corner: '7px', tokens: {
    ground: '#bcd79d', panel: '#fff9e6', ink: '#2c1d12', soft: '#574230', line: '#8d7350', accent: '#274690', onAccent: '#ffffff', glow: '#f5bd35',
    now: '#cbdaf4', routine: '#d2e6c1', dump: '#f5dc98', week: '#c9e3e8', wins: '#f4cdb9' } },
  night: { name: 'Moonlight', dark: true, display: gotisch, corner: '7px', tokens: {
    ground: '#12213b', panel: '#1d3150', ink: '#f8eed3', soft: '#cdc6b2', line: '#7289af', accent: '#f0c258', onAccent: '#2c1d12', glow: '#ffd872',
    now: '#2f4377', routine: '#22504b', dump: '#57482d', week: '#28496a', wins: '#5c3549' } },
}

type Look = Pick<Settings, 'theme' | 'highContrast' | 'quiet'> & Partial<Pick<Settings, 'mode' | 'realm'>>
export const themeFor = (s: Look): Theme => (s.mode === 'rpg' ? REALMS[s.realm ?? 'day'] : THEMES[s.theme]) ?? THEMES.lavender

export function tokensFor(s: Look): Tokens {
  const theme = themeFor(s)
  let t = theme.tokens
  if (s.quiet) t = { ...t, now: t.panel, routine: t.panel, dump: t.panel, week: t.panel, wins: t.panel }
  if (s.highContrast) {
    const [bg, fg] = theme.dark ? ['#000000', '#ffffff'] : ['#ffffff', '#000000']
    t = { ...t, ground: bg, panel: bg, ink: fg, soft: fg, line: fg, accent: theme.dark ? '#ffe45c' : '#1a0dab', onAccent: bg, now: bg, routine: bg, dump: bg, week: bg, wins: bg }
  }
  return t
}

export function applyTheme(s: Settings) {
  const root = document.documentElement
  const theme = themeFor(s)
  const t = tokensFor(s)
  for (const [k, v] of Object.entries(t)) root.style.setProperty('--' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), v)
  root.style.setProperty('--display', theme.display)
  root.style.setProperty('--corner', theme.corner)
  root.style.colorScheme = theme.dark ? 'dark' : 'light'
  root.style.fontSize = `${s.textSize}%`
  root.dataset.mode = s.mode
  root.dataset.density = s.density
  root.dataset.motion = s.reduceMotion || s.quiet ? 'off' : 'on'
  root.dataset.quiet = String(s.quiet)
  root.dataset.contrast = s.highContrast ? 'high' : 'normal'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.ground)
}
