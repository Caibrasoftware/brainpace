import { useState } from 'react'
import { Bell, CircleUserRound, LayoutGrid, Palette, Settings as Gear, Sparkles } from 'lucide-react'
import { useApp } from '../app-state'
import { saveSettings } from '../data/store'
import { useSync } from '../data/sync'
import type { Settings } from '../data/types'
import { REALMS, THEMES } from '../lib/themes'
import { SuggestionRow, useSuggestions } from './Suggestions'
import { Dialog } from './ui'

const SYNC = { device: 'Saved on this device', syncing: 'Saving to your account…', synced: 'Saved to your account', offline: 'Offline. Saved on this device', 'signed-out': 'Signed out' }

export function TopBar({ title }: { title: string }) {
  const { settings: s } = useApp()
  const sync = useSync()
  const list = useSuggestions()
  const [open, setOpen] = useState<'bell' | 'me' | null>(null)
  const rpg = s.mode === 'rpg'
  const close = () => setOpen(null)
  return (
    <header className="topbar">
      <p className="where"><LayoutGrid aria-hidden />{title}</p>
      <label className="pill"><Palette aria-hidden /><span className="sr">Theme</span>
        <select value={rpg ? s.realm : s.theme} onChange={(e) => void saveSettings(rpg ? { realm: e.target.value as Settings['realm'] } : { theme: e.target.value })}>
          {Object.entries(rpg ? REALMS : THEMES).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}</select></label>
      <button type="button" className="pill round" aria-label={list.length ? `Suggestions, ${list.length} new` : 'Suggestions, none new'} onClick={() => setOpen('bell')}><Bell aria-hidden />{list.length > 0 && <i className="dot" />}</button>
      <button type="button" className="pill profile" onClick={() => setOpen('me')}><span className="avatar" aria-hidden>{(s.name || 'Y').charAt(0).toUpperCase()}</span><span className="profile-name">{s.name || 'You'}</span></button>

      {open === 'bell' && <Dialog title="Suggestions" onClose={close} className="sheet">
        {list.length ? <ul className="suggestions">{list.map((x) => <SuggestionRow key={x.id} s={x} onGo={close} />)}</ul> : <p>Nothing needs you right now. When something you’ve added connects to something else, it’ll show up here.</p>}
        <p><small>These come from what you’ve typed in, worked out on this device. Nothing happens until you press a button. <a href="#bestie-lab" onClick={close}>Choose what’s off limits</a></small></p>
      </Dialog>}
      {open === 'me' && <Dialog title={s.name || 'You'} onClose={close}>
        <p role="status">{SYNC[sync.status]}{sync.email && ` (${sync.email})`}</p>
        <nav className="links" aria-label="You" onClick={close}><a href="#my-account"><CircleUserRound aria-hidden />Account</a><a href="#bestie-lab"><Sparkles aria-hidden />Bestie Lab</a><a href="#my-settings"><Gear aria-hidden />Settings</a></nav>
      </Dialog>}
    </header>
  )
}
