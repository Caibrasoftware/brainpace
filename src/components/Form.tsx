import { useState, type FormEvent, type ReactNode } from 'react'

export interface Field { id: string; label: string; type?: string; auto?: string; min?: number; max?: number }

/** A small form that shows its own errors and can't be sent twice. */
export function Form({ fields, button, run, start = {}, children }: { fields: Field[]; button: string; run: (v: Record<string, string>) => Promise<unknown>; start?: Record<string, string>; children?: ReactNode }) {
  const [v, setV] = useState<Record<string, string>>(start)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(''); try { await run(v) } catch (x) { setError((x as Error).message) } finally { setBusy(false) } }
  return <form className="stack" onSubmit={(e) => void submit(e)}>
    {fields.map((f) => <label key={f.id} className="field">{f.label}<input required name={f.id} type={f.type ?? 'text'} autoComplete={f.auto ?? 'off'} minLength={f.min} maxLength={f.max} value={v[f.id] ?? ''} onChange={(e) => setV({ ...v, [f.id]: e.target.value })} /></label>)}
    {children}
    {error && <p className="error" role="alert">{error}</p>}
    <button type="submit" className="main" disabled={busy}>{busy ? 'One moment…' : button}</button>
  </form>
}
