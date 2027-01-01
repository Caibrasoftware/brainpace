import { useState } from 'react'
import { useApp, useTaskActions } from '../app-state'
import { add } from '../data/store'
import { Dialog } from './ui'
import { say } from '../lib/words'

export function Capture({ onClose }: { onClose: () => void }) {
  const { day, toast } = useApp()
  const { addTo } = useTaskActions()
  const [text, setText] = useState('')
  const go = (to: 'today' | 'later' | 'dump') => {
    const t = text.trim()
    if (!t) return
    if (to === 'dump') { void add('thought', { text: t, createdAt: Date.now(), kept: false }); toast(say('Saved in Brain dump.')) }
    else void addTo(t, to === 'today' ? day : null)
    onClose()
  }
  return (
    <Dialog title="Get it out of your head" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); go('today') }}>
        <label className="field"><span className="sr">{say('What is it?')}</span><input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Call the dentist" /></label>
        <footer>
          <button type="submit" className="main" disabled={!text.trim()}>{say('Add to today')}</button>
          <button type="button" disabled={!text.trim()} onClick={() => go('later')}>{say('Save for later')}</button>
          <button type="button" disabled={!text.trim()} onClick={() => go('dump')}>{say('Put in Brain dump')}</button>
        </footer>
      </form>
    </Dialog>
  )
}
