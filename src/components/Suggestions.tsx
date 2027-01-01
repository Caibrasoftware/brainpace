import { X } from 'lucide-react'
import { useApp, useKitchen } from '../app-state'
import { saveSettings } from '../data/store'
import { suggest, type Suggestion } from '../lib/suggest'

export function useSuggestions() {
  const s = useApp()
  const kitchen = useKitchen()
  return suggest(s, kitchen)
}

export function SuggestionRow({ s: x, onGo }: { s: Suggestion; onGo?: () => void }) {
  const { settings, toast } = useApp()
  return (
    <li className="suggestion">
      <div><strong>{x.text}</strong><span>{x.why}</span></div>
      <div className="buttons">
        {x.action && <button type="button" onClick={() => void x.action!.run().then(() => { if (x.action!.done) toast(x.action!.done) })}>{x.action.label}</button>}
        {!x.action && <a className="button" href={'#' + x.href} onClick={onGo}>Take a look</a>}
        <button type="button" className="icon" aria-label={`Dismiss: ${x.text}`} onClick={() => void saveSettings({ dismissed: [...settings.dismissed.slice(-99), x.id] })}><X aria-hidden /></button>
      </div>
    </li>
  )
}
/** The suggestions that belong on one page. Shows nothing at all when there are none. */
export function Suggestions({ topics, most = 2 }: { topics: Suggestion['topic'][]; most?: number }) {
  const list = useSuggestions().filter((s) => topics.includes(s.topic)).slice(0, most)
  return list.length ? <ul className="suggestions" aria-label="Suggestions">{list.map((s) => <SuggestionRow key={s.id} s={s} />)}</ul> : null
}
