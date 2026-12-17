import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Dialog, EmptyState, Input } from '@/components/ui'
import { Button } from '@/components/ui/Button'
import { addAdminAllergen, demoPasswordError, removeAdminAllergen, saveAdminDisplayName, useAdminPreferences } from '@/state/adminPreferences'
import { getRole, useRole } from '@/state/session'

const fieldStyle = 'bg-white'
type Feedback = { type: 'error' | 'status'; message: string }

function Panel({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="rounded-2xl border border-border-default bg-white p-5 sm:p-6">
    <h2 id={id} className="text-lg font-bold tracking-tight text-text-primary">{title}</h2>
    <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-text-secondary">{description}</p>
    <div className="mt-5">{children}</div>
  </section>
}
function Message({ id, feedback }: { id?: string; feedback: Feedback | null }) {
  if (!feedback) return null
  return <p id={id} role={feedback.type === 'error' ? 'alert' : 'status'} className={'my-2 text-sm font-medium ' + (feedback.type === 'error' ? 'text-error-red' : 'text-text-primary')}>{feedback.message}</p>
}

function DemoPassword({ onClose, onComplete }: { onClose: () => void; onComplete: () => void }) {
  const newPassword = useRef<HTMLInputElement>(null)
  const confirmation = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<Feedback | null>(null)
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (getRole() !== 'admin') return onClose()
    const result = demoPasswordError(newPassword.current?.value ?? '', confirmation.current?.value ?? '')
    if (result) {
      setError({ type: 'error', message: result })
      if (result === 'The passwords don’t match.') confirmation.current?.focus()
      else newPassword.current?.focus()
      return
    }
    e.currentTarget.reset()
    onComplete()
  }
  return <Dialog aria-labelledby="password-title" aria-describedby="password-help" onDismiss={onClose}
    className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-border-default bg-white p-6 shadow-raised backdrop:bg-slate-950/40">
    <h2 id="password-title" className="text-xl font-bold text-text-primary">Change password</h2>
    <p id="password-help" className="mt-2 text-sm leading-relaxed text-text-secondary">Demo only. Use a sample password you don’t use anywhere else. Nothing is saved and sign-in won’t change.</p>
    <form autoComplete="off" className="mt-5 grid gap-4" onSubmit={submit} noValidate>
      <div>
        <label htmlFor="demo-new-password" className="mb-1.5 block text-sm font-semibold text-text-primary">New password</label>
        <Input id="demo-new-password" type="password" autoComplete="new-password" aria-describedby="demo-password-requirements" maxLength={128} ref={newPassword} className={fieldStyle} />
        <p id="demo-password-requirements" className="mt-1.5 text-xs text-text-secondary">Use at least 12 characters.</p>
      </div>
      <div>
        <label htmlFor="demo-confirm-password" className="mb-1.5 block text-sm font-semibold text-text-primary">Confirm password</label>
        <Input id="demo-confirm-password" type="password" autoComplete="new-password" maxLength={128} ref={confirmation} className={fieldStyle} />
      </div>
      <Message feedback={error} />
      <div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Test change</Button></div>
    </form>
  </Dialog>
}

export function Settings() {
  const role = useRole()
  const { displayName, allergens } = useAdminPreferences()
  const [nameEdit, setNameEdit] = useState<string | null>(null)
  const [allergen, setAllergen] = useState('')
  const [nameFeedback, setNameFeedback] = useState<Feedback | null>(null)
  const [allergenFeedback, setAllergenFeedback] = useState<Feedback | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(null)
  const allergenInput = useRef<HTMLInputElement>(null)
  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = saveAdminDisplayName(role, nameEdit ?? displayName)
    if (result.ok) setNameEdit(null)
    setNameFeedback(result.ok ? { type: 'status', message: 'Name saved in this browser.' } : { type: 'error', message: result.message })
  }
  function addAllergen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = addAdminAllergen(role, allergen)
    if (result.ok) setAllergen('')
    setAllergenFeedback(result.ok ? { type: 'status', message: 'Allergen added.' } : { type: 'error', message: result.message })
    allergenInput.current?.focus()
  }
  function removeAllergen(name: string) {
    const result = removeAdminAllergen(role, name)
    setAllergenFeedback(result.ok ? { type: 'status', message: name + ' removed.' } : { type: 'error', message: result.message })
    if (result.ok) allergenInput.current?.focus()
  }
  return <div className="mx-auto max-w-[880px]">
    <header className="mb-6"><h1 className="text-3xl font-bold tracking-tight text-text-primary">Settings</h1>
      <p className="mt-2 text-sm text-text-secondary">Manage your profile and custom allergens.</p></header>
    {role !== 'admin' ? <EmptyState kind="permission" icon="lock" title="Settings are admin-only" description="An admin can manage their profile and the workspace’s custom allergens." /> :
      <div className="grid gap-4">
        <Panel id="profile-heading" title="Your profile" description="Set the name shown in your admin account menu. Changes are saved in this browser.">
          <form onSubmit={saveName} noValidate>
            <label htmlFor="admin-display-name" className="mb-1.5 block text-sm font-semibold text-text-primary">Display name</label>
            <div className="flex flex-col items-start gap-2 sm:flex-row">
              <Input id="admin-display-name" className={fieldStyle + ' max-w-md'} autoComplete="name" maxLength={60}
                aria-invalid={nameFeedback?.type === 'error' || undefined} aria-describedby={nameFeedback ? 'name-feedback' : undefined}
                value={nameEdit ?? displayName} onChange={(e) => { setNameEdit(e.target.value); setNameFeedback(null) }} />
              <Button type="submit" className="min-h-11" disabled={nameEdit === null || nameEdit.trim() === displayName}>Save name</Button>
            </div>
            <Message id="name-feedback" feedback={nameFeedback} />
          </form>
        </Panel>
        <Panel id="password-heading" title="Password" description="This demo isn’t connected to a sign-in provider. You can try the password change flow without changing your login.">
          <Button variant="secondary" className="min-h-11" onClick={() => { setPasswordFeedback(null); setShowPassword(true) }}>Change password</Button>
          <Message feedback={passwordFeedback} />
          {showPassword && <DemoPassword onClose={() => setShowPassword(false)} onComplete={() => {
            setShowPassword(false)
            setPasswordFeedback({ type: 'status', message: 'Demo check passed. No password was changed or saved.' })
          }} />}
        </Panel>
        <Panel id="allergen-heading" title="Custom allergens" description="Keep a local list of additional allergens for this demo. This list doesn’t change published recipes or food labels.">
          <form onSubmit={addAllergen} noValidate>
            <label htmlFor="custom-allergen" className="mb-1.5 block text-sm font-semibold text-text-primary">Allergen name</label>
            <div className="flex flex-col items-start gap-2 sm:flex-row">
              <Input id="custom-allergen" ref={allergenInput} className={fieldStyle + ' max-w-md'} placeholder="e.g., Lupin" maxLength={48} value={allergen}
                aria-invalid={allergenFeedback?.type === 'error' || undefined} aria-describedby={allergenFeedback ? 'allergen-feedback' : undefined}
                onChange={(e) => { setAllergen(e.target.value); setAllergenFeedback(null) }} />
              <Button type="submit" className="min-h-11">Add allergen</Button>
            </div>
            <Message id="allergen-feedback" feedback={allergenFeedback} />
          </form>
          {allergens.length === 0 ? <p className="mt-5 rounded-xl border border-dashed border-border-default px-4 py-4 text-sm text-text-secondary">No custom allergens yet.</p> : (
            <ul aria-label="Custom allergen list" className="mt-5 divide-y divide-border-default rounded-xl border border-border-default">
              {allergens.map((name) => <li key={name} className="flex items-center justify-between gap-3 px-4 py-2">
                <span className="min-w-0 break-words text-sm font-medium text-text-primary">{name}</span>
                <Button variant="ghost" aria-label={'Remove ' + name} onClick={() => removeAllergen(name)}>Remove</Button>
              </li>)}
            </ul>
          )}
        </Panel>
      </div>}
  </div>
}
