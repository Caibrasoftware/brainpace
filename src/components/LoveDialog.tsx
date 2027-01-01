import { useState } from 'react'
import { useApp } from '../app-state'
import { add } from '../data/store'
import { uuid } from '../data/household'
import { Choice, Dialog } from './ui'

const LOVE = ['Thinking about you.', 'Thank you for today.', 'I’m glad it’s you.', 'You don’t have to answer. Just love you.', 'Proud of you.']
const FEEL = ['Good', 'Tired', 'Stretched thin', 'Anxious', 'Lonely', 'Not sure']
const NEED = ['Nothing, just saying hi', 'A hug', 'Some quiet', 'Help with something', 'A talk later', 'To laugh']

/** Writes something small. It goes out only when the person presses the button, and always says truthfully what happened. */
export function LoveDialog({ kind, draft = '', onClose }: { kind: 'love' | 'checkin'; draft?: string; onClose: () => void }) {
  const { settings, home, day, toast } = useApp()
  const connected = home.members.find((m) => m.id === home.partner?.connected)?.name
  const who = connected ?? settings.partner
  const [text, setText] = useState(draft)
  const [feel, setFeel] = useState(''), [need, setNeed] = useState('')
  const [error, setError] = useState('')
  const body = kind === 'love' ? text.trim() : [feel && `I’m feeling ${feel.toLowerCase()}.`, need && (need.startsWith('Nothing') ? 'I don’t need anything, just saying hi.' : `What would help: ${need.toLowerCase()}.`), text.trim()].filter(Boolean).join(' ')
  const log = (via: 'sent' | 'copied') => add('note', { to: who, kind, body, day, createdAt: Date.now(), via })
  const send = async () => { setError(''); if (await home.act('note_send', { note: uuid(), note_kind: kind, note_body: body })) { toast(`Sent to ${who}.`); onClose() } else setError('That didn’t send. Your words are still here, so you can try again or copy them.') }
  const copy = async () => {
    try { if (typeof navigator.share === 'function') await navigator.share({ text: body }); else await navigator.clipboard.writeText(body) } catch (e) { if ((e as Error).name === 'AbortError') return; setError('Couldn’t copy it. Select the words below and copy them yourself.'); return }
    await log('copied'); toast(typeof navigator.share === 'function' ? 'Handed to your messaging app.' : `Copied. Paste it to ${who} wherever you two talk.`); onClose()
  }
  return (
    <Dialog title={kind === 'love' ? `Send love to ${who}` : `Check in with ${who}`} onClose={onClose} className="sheet">
      {kind === 'love' ? <div className="chips">{LOVE.map((l) => <button key={l} type="button" className="chip" aria-pressed={text === l} onClick={() => setText(l)}>{l}</button>)}</div>
        : <><Choice label="How are you, really?" value={feel} onChange={setFeel} options={FEEL.map((v) => ({ value: v, label: v }))} /><Choice label="What would help?" value={need} onChange={setNeed} options={NEED.map((v) => ({ value: v, label: v }))} /></>}
      <label className="field">{kind === 'love' ? 'Or in your own words' : 'Anything to add?'}<textarea rows={3} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} /></label>
      {kind === 'checkin' && body && <p className="reads">{body}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <footer>{connected && <button type="button" className="main" disabled={!body} onClick={() => void send()}>Send to {who}</button>}<button type="button" className={connected ? '' : 'main'} disabled={!body} onClick={() => void copy()}>{typeof navigator.share === 'function' ? 'Share it' : 'Copy it'}</button></footer>
      <p><small>{connected ? `Only ${who} will see it. They don’t have to answer.` : `You and ${who} aren’t connected in BrainPace, so it goes through your own messages.`}</small></p>
    </Dialog>
  )
}
