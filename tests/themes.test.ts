import { expect, it } from 'vitest'
import { REALMS, THEMES, tokensFor, type Tokens } from '../src/lib/themes'

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
const GROUNDS: (keyof Tokens)[] = ['ground', 'panel', 'now', 'routine', 'dump', 'week', 'wins']

const LOOKS = [...Object.keys(THEMES).map((theme) => ({ name: theme, theme })), ...(Object.keys(REALMS) as ('day' | 'night')[]).map((realm) => ({ name: `rpg ${realm}`, theme: 'lavender', mode: 'rpg' as const, realm }))]
for (const { name: theme, ...look } of LOOKS) for (const highContrast of [false, true]) {
  it(`${theme}${highContrast ? ', high contrast' : ''}: text is readable everywhere`, () => {
    const t = tokensFor({ ...look, highContrast, quiet: false })
    for (const g of GROUNDS) {
      expect(contrast(t.ink, t[g]), `ink on ${g}`).toBeGreaterThanOrEqual(7)
      expect(contrast(t.soft, t[g]), `soft on ${g}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t.accent, t[g]), `accent shapes on ${g}`).toBeGreaterThanOrEqual(3)
    }
    expect(contrast(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5)
  })
}
