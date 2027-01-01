import { useEffect, useState } from 'react'
import { useApp } from '../app-state'
import { Form, type Field } from '../components/Form'
import { Choice, Dialog } from '../components/ui'
import { backend } from '../data/backend'
import { changeEmail, changePassword, clearNotice, deleteAccount, finishRecovery, forgotPassword, leave, signIn, signOutOthers, signUp, syncNow, unsentCount, useSync } from '../data/sync'

const EMAIL: Field = { id: 'email', label: 'Email', type: 'email', auto: 'email' }
const CURRENT: Field = { id: 'password', label: 'Password', type: 'password', auto: 'current-password' }
const fresh = (label: string): Field => ({ id: 'next', label: `${label}, 10 characters or more`, type: 'password', auto: 'new-password', min: 10, max: 72 })

export function Account() {
  const sync = useSync()
  return (
    <>
      <div className="page-top"><h1>Account</h1></div>
      {sync.notice && <section className="welcome" role="alert"><p>{sync.notice}</p><div className="buttons"><button type="button" onClick={clearNotice}>OK</button></div></section>}
      <div className="settings">
        {!backend ? <section><h2>Saved on this device</h2><p>{__PREVIEW__ ? 'Accounts aren’t part of this preview. What you type stays in this browser.' : 'Accounts aren’t switched on for this copy of BrainPace yet. Everything you add is kept in this browser, and you can export it from Settings.'}</p></section>
          : sync.recovering ? <Recover /> : sync.email && sync.status !== 'signed-out' ? <SignedIn email={sync.email} /> : <SignedOut email={sync.email} />}
        <Privacy />
      </div>
    </>
  )
}

function Recover() {
  const { toast } = useApp()
  return <section><h2>Choose a new password</h2><p>Your other devices will need to sign in again.</p>
    <Form button="Save new password" fields={[fresh('New password')]} run={async (v) => { await finishRecovery(v.next); toast('Password saved. You’re signed in.') }} /></section>
}

function SignedOut({ email }: { email: string | null }) {
  const { toast } = useApp()
  const [mode, setMode] = useState<'new' | 'in' | 'forgot'>(email ? 'in' : 'new')
  const [sent, setSent] = useState('')
  const [leaving, setLeaving] = useState(false)
  if (sent) return <section><h2>Check your email</h2><p>{sent}</p><p>Nothing after a few minutes? Look in spam, or try again.</p><div className="buttons"><button type="button" onClick={() => { setSent(''); setMode('in') }}>Back to sign in</button></div></section>
  return (
    <section><h2>{email ? 'Sign in again' : 'Use it on your phone and computer'}</h2>
      <p>{email ? `Your data for ${email} is still on this device. Sign in to keep it in sync.` : 'You don’t need an account. With one, your devices stay in step and you can share chores with your household. What’s on this device moves into it.'}</p>
      {mode !== 'forgot' && !email && <Choice label="Account" hideLabel value={mode} onChange={setMode} options={[{ value: 'new', label: 'New account' }, { value: 'in', label: 'I have one' }]} />}
      {mode === 'new' && <Form key="new" button="Create account" fields={[EMAIL, fresh('Password')]} run={async (v) => {
        if (await signUp(v.email, v.next)) toast('Account created.')
        else setSent(`If ${v.email.trim()} is new here, we’ve sent it a link. Open it to finish making your account.`)
      }}><label className="tick"><input type="checkbox" required />I’m 13 or older</label></Form>}
      {mode === 'in' && <><Form key="in" button="Sign in" start={{ email: email ?? '' }} fields={[EMAIL, CURRENT]} run={async (v) => { await signIn(v.email, v.password); toast('Signed in.') }} />
        <button type="button" className="text" onClick={() => setMode('forgot')}>Forgot your password?</button></>}
      {mode === 'forgot' && <><Form key="forgot" button="Email me a link" start={{ email: email ?? '' }} fields={[EMAIL]} run={async (v) => { await forgotPassword(v.email); setSent(`If ${v.email.trim()} has an account, we’ve sent it a link to choose a new password.`) }} />
        <button type="button" className="text" onClick={() => setMode('in')}>Back to sign in</button></>}
      {email && <button type="button" className="text" onClick={() => setLeaving(true)}>Remove this account from this device</button>}
      {leaving && <Leave onClose={() => setLeaving(false)} />}
    </section>
  )
}

const STATUS = { device: '', syncing: 'Saving to your account…', synced: 'Everything is saved to your account.', offline: 'Can’t reach your account. Changes are safe on this device and will sync when it’s back.', 'signed-out': '' }

function SignedIn({ email }: { email: string }) {
  const sync = useSync()
  const { toast } = useApp()
  const [ask, setAsk] = useState<'leave' | 'password' | 'email' | 'delete' | null>(null)
  const close = () => setAsk(null)
  return <>
    <section><h2>Signed in</h2>
      <p><strong>{email}</strong></p><p role="status">{STATUS[sync.status]}</p>
      <div className="buttons"><button type="button" onClick={() => void syncNow()}>Sync now</button><button type="button" onClick={() => void syncNow().then(() => setAsk('leave'))}>Sign out</button></div>
    </section>
    <section><h2>Security</h2>
      <div className="buttons">
        <button type="button" onClick={() => setAsk('password')}>Change password</button><button type="button" onClick={() => setAsk('email')}>Change email</button>
        <button type="button" onClick={() => void signOutOthers().then(() => toast('Your other devices will be signed out within an hour.'), (e: Error) => toast(e.message))}>Sign out other devices</button>
        <button type="button" onClick={() => setAsk('delete')}>Delete account</button>
      </div>
    </section>
    {ask === 'leave' && <Leave onClose={close} />}
    {ask === 'password' && <Dialog title="Change password" onClose={close}><Form button="Change password" fields={[{ ...CURRENT, label: 'Current password' }, fresh('New password')]} run={async (v) => { await changePassword(v.password, v.next); close(); toast('Password changed. Other devices need to sign in again.') }} /></Dialog>}
    {ask === 'email' && <Dialog title="Change email" onClose={close}><Form button="Send confirmation" fields={[{ ...EMAIL, label: 'New email' }, CURRENT]} run={async (v) => { await changeEmail(v.password, v.email); close(); toast('Check your email to confirm the new address.') }} /></Dialog>}
    {ask === 'delete' && <Dialog title="Delete your account?" onClose={close}><p>This erases your account and everything in it, here and on the server, and takes you out of your household. It can’t be undone. Export your data from Settings first if you want a copy.</p>
      <Form button="Delete account" fields={[CURRENT]} run={async (v) => { await deleteAccount(v.password); toast('Account deleted.') }} /></Dialog>}
  </>
}

function Leave({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [unsent, setUnsent] = useState(0)
  useEffect(() => { void unsentCount().then(setUnsent) }, [])
  return <Dialog title="Sign out of this device?" onClose={onClose}>
    <p>{unsent ? `${unsent} ${unsent === 1 ? 'change hasn’t' : 'changes haven’t'} reached your account yet. Signing out now erases ${unsent === 1 ? 'it' : 'them'}.` : 'Your account keeps everything. This device’s copy is removed.'}</p>
    <footer><button type="button" className="main" onClick={() => void leave().then(() => { onClose(); toast('Signed out.') })}>{unsent ? 'Sign out and lose those changes' : 'Sign out'}</button><button type="button" onClick={onClose}>Stay</button></footer>
  </Dialog>
}

function Privacy() {
  return <section><h2>Who can see what</h2>
    <dl className="who">
      <div><dt>Only you</dt><dd>Tasks, steps, notes, brain dumps, routines, focus time, capacity, progress and Bestie</dd></div>
      <div><dt>Your household</dt><dd>The name you chose there, shared chores, who has each one, its day and whether it’s done</dd></div>
    </dl>
    <p>Other people who use BrainPace can’t see your private things. Whoever runs this BrainPace could technically open its database, because it isn’t end-to-end encrypted.</p></section>
}
