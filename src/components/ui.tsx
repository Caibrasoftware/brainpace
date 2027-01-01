import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { burst } from '../lib/scroll'
import { say } from '../lib/words'

export function CheckButton({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return <button type="button" role="checkbox" aria-checked={on} aria-label={label} className="check" onClick={(e) => { if (!on) burst(e.currentTarget); onClick() }}><span>{on && <Check aria-hidden strokeWidth={3.5} />}</span></button>
}

export function Choice<T extends string | number>({ label, value, options, onChange, hideLabel }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; hideLabel?: boolean
}) {
  const name = useId()
  return (
    <fieldset className="choice">
      <legend className={hideLabel ? 'sr' : undefined}>{say(label)}</legend>
      <div>{options.map((o) => (
        <label key={o.value}><input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} /><span>{say(o.label)}</span></label>
      ))}</div>
    </fieldset>
  )
}

export function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <div className="toggle">
      <label htmlFor={id}>{say(label)}{hint && <small>{say(hint)}</small>}</label>
      <input id={id} type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
    </div>
  )
}

export function Dialog({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className={className} aria-label={say(title)} onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="dialog-body">
        <header><h2>{say(title)}</h2><button type="button" className="icon" aria-label="Close" onClick={onClose}><X aria-hidden /></button></header>
        {children}
      </div>
    </dialog>
  )
}
