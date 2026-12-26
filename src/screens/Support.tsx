import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Field'
import { LiveMessage } from '@/components/ui/Feedback'
import { ArrowRight, AlertTriangle, Bug, CheckCircle2, LifeBuoy } from '@/theme/AdminGlyphs'
import './support.css'

const TYPES = ['Bug', 'System error', 'Help / Support'] as const
const REASONS: Record<(typeof TYPES)[number], { icon: typeof Bug; caption: string }> = {
  Bug: {icon: Bug, caption: 'Something doesn’t work as expected.'},
  'System error': {icon: AlertTriangle, caption: 'A page, upload, or job has failed.'},
  'Help / Support': {icon: LifeBuoy, caption: 'Get help using the admin workspace.'},
}
const IMPACTS = ['I can still work', 'My work is partly blocked', 'I can’t continue']
const FEATURES = ['Dashboard', 'ForkStudio', 'Recipe or Fast Hack editor', 'Image generation', 'Bulk import', 'Account or sign-in', 'Other / Not sure']
const empty = { type: '', title: '', description: '', impact: '', feature: '' }
type Field = keyof typeof empty
type Phase = 'home' | 'form' | 'sending' | 'error' | 'success'
const labels: Record<Field, string> = {type:'Choose an issue type.', title:'Enter a short title.', description:'Tell us what happened.', impact:'Choose an impact.', feature:'Choose a page or feature.'}
const DEMO_TIMEOUT = 500
export function Support() {
  const [draft, setDraft] = useState(empty)
  const [phase, setPhase] = useState<Phase>('home')
  const [errors, setErrors] = useState<Field[]>([])
  const [simulateFailure, setSimulateFailure] = useState(false)
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const lock = useRef(false)
  const [receipt, setReceipt] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => { if (phase === 'success' || phase === 'error' || phase === 'form') heading.current?.focus() }, [phase])

  function update(field: Field, value: string) {
    setDraft(d => ({...d,[field]:value}))
    setErrors(e => e.filter(f => f !== field))
  }
  function start(type?: (typeof TYPES)[number]) {
    setDraft(d => ({ ...d, type: type ?? d.type })); setErrors([]); setCopied(false); setReceipt(''); setPhase('form')
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const next = (Object.keys(empty) as Field[]).filter(f => !draft[f].trim())
    setErrors(next)
    if (next.length) {
      const field=panel.current?.querySelector<HTMLElement>('[data-field-name="' + next[0] + '"]') ?? panel.current?.querySelector<HTMLElement>('[name="' + next[0] + '"]'); field?.focus()
      return
    }
    lock.current = true
    setPhase('sending')
    timer.current = window.setTimeout(() => {
      lock.current = false
      if (simulateFailure) {
        setSimulateFailure(false)
        setPhase('error')
      } else {
        setReceipt('DEMO-' + crypto.randomUUID().slice(0,8).toUpperCase())
        setPhase('success')
      }
    }, DEMO_TIMEOUT)
  }
  const sending = phase === 'sending'
  const invalid = (key: Field) => ({
    'aria-invalid': errors.includes(key) || undefined,
    'aria-describedby': errors.includes(key) ? 'support-error-' + key : undefined,
  })
  const error = (key: Field) => errors.includes(key) && <small id={'support-error-' + key} className="ft-support__input-error" role="alert">{labels[key]}</small>

  return <div className="ft-support" ref={panel}>
    <div className="ft-support__header">
      <div><div className="ft-support__eyebrow">WORKSPACE / SUPPORT</div>
        <h1 ref={phase === 'form' ? heading : undefined} tabIndex={-1}>{phase === 'home' || phase === 'success' ? 'Support' : 'Report an issue'}</h1>
        <p>{phase === 'home' ? 'Report a problem or ask for help.' : 'Tell us what happened and where you saw it.'}</p></div>
    </div>
    {phase === 'home' && <>
      <section className="ft-support__hero">
        <LifeBuoy aria-hidden="true" className="ft-support__hero-mark"/>
        <div className="ft-support__hero-copy">
          <span className="ft-support__kicker">HELP CENTER</span>
          <h2>How can we help?</h2><p>Tell us what happened and where you saw it.</p>
          <Button variant="plain" type="button" className="ft-support__primary" onClick={() => start()}>{draft.title ? 'Resume report' : 'Report an issue'} <ArrowRight size={17} aria-hidden="true"/></Button>
        </div>
      </section>
      <section aria-labelledby="support-topics" className="ft-support__topic-section">
        <h2 id="support-topics">Choose a topic</h2>
        <div className="ft-support__topics">{TYPES.map(type => {const {icon: Icon,caption} = REASONS[type];return <Button key={type} variant="plain" type="button" className="ft-support__topic" onClick={() => start(type)}>
          <span className="ft-support__topic-icon"><Icon aria-hidden="true" size={19}/></span>
          <strong>{type}</strong><span className="ft-support__topic-copy">{caption}</span>
          <ArrowRight className="ft-support__topic-arrow" size={17} aria-hidden="true"/>
        </Button>})}</div>
      </section>
    </>}
    {phase === 'success' && <section className="ft-support__card" aria-label="Demo confirmation">
      <CheckCircle2 size={28} aria-hidden="true" className="ft-support__success-icon"/>
      <h2 ref={heading} tabIndex={-1}>Demo report received</h2>
      <p>No Jira ticket was created and nothing was sent.</p>
      <div className="ft-support__receipt"><div><small>Example reference</small><strong>{receipt}</strong></div>
        <Button variant="plain" type="button" onClick={async () => {try { await navigator.clipboard.writeText(receipt); setCopied(true) } catch { setCopied(false) }}}>{copied ? 'Copied' : 'Copy reference'}</Button></div>
      <Button variant="plain" type="button" className="ft-support__primary" onClick={() => {setDraft(empty); setPhase('home')}}>Back to Support</Button>
    </section>}
    {phase !== 'home' && phase !== 'success' && <div className="ft-support__workbench"><form className="ft-support__card" onSubmit={submit} noValidate aria-busy={sending}>
      <div className="ft-support__form-intro"><h2>Report details</h2><p>Fields marked * are required.</p></div>
      <fieldset disabled={sending} className="ft-support__fields">
        <legend className="ft-support__sr">Report details</legend>
        <fieldset className="ft-support__types">
          <legend>Issue type <span aria-hidden="true">*</span></legend>
          <div>{TYPES.map(type => <label key={type}><Input unstyled type="radio" name="type" value={type} checked={draft.type===type} onChange={() => update('type',type)} required {...invalid('type')}/><span>{type}</span></label>)}</div>
          {error('type')}
        </fieldset>
        <label>Title *<Input unstyled name="title" required maxLength={120} placeholder="e.g. Recipe editor won’t save" value={draft.title} onChange={e => update('title',e.target.value)} {...invalid('title')}/>{error('title')}</label>
        <label>What happened? *<Textarea unstyled name="description" required maxLength={2000} rows={4} placeholder="What were you doing, and what did you expect to happen?" value={draft.description} onChange={e => update('description',e.target.value)} {...invalid('description')}/>{error('description')}</label>
        <div className="ft-support__grid">
          <label>Impact *<Select unstyled name="impact" required value={draft.impact} onChange={e=>update('impact',e.target.value)} {...invalid('impact')}><option value="">Choose an impact</option>{IMPACTS.map(v=><option key={v}>{v}</option>)}</Select>{error('impact')}</label>
          <label>Page or feature *<Select unstyled name="feature" required value={draft.feature} onChange={e=>update('feature',e.target.value)} {...invalid('feature')}><option value="">Choose a feature</option>{FEATURES.map(v=><option key={v}>{v}</option>)}</Select>{error('feature')}</label>
        </div>
      </fieldset>
      {phase === 'error' && <LiveMessage as="div" className="ft-support__error" role="alert"><h2 ref={heading} tabIndex={-1}>Couldn’t send your demo report</h2><p>Your details are still here. Try again.</p></LiveMessage>}
      <p className="ft-support__muted">Preview only. No information leaves this screen.</p>
      <div className="ft-support__actions">
        <Button variant="plain" type="submit" className="ft-support__primary" disabled={sending}>{sending ? 'Sending…' : phase === 'error' ? 'Try again' : 'Send demo report'}</Button>
        <Button variant="plain" type="button" disabled={sending} onClick={() => {setPhase('home')}}>Back to Support</Button>
      </div>
      <LiveMessage as="div" className="ft-support__sr">{sending ? 'Sending your demo report' : ''}</LiveMessage>
      {import.meta.env.DEV && <details className="ft-support__demo"><summary>Preview controls</summary><label><Input unstyled type="checkbox" checked={simulateFailure} onChange={e=>setSimulateFailure(e.target.checked)} disabled={sending}/> Simulate a failed submission</label></details>}
    </form>
    <aside className="ft-support__help" aria-label="Reporting tips">
      <span className="ft-support__topic-icon"><LifeBuoy size={17} aria-hidden="true"/></span>
      <h2>What to include</h2>
      <ul><li>What you clicked or tried</li><li>What you expected to happen</li><li>Any error message you saw</li></ul>
      <p>Leave out passwords and personal data.</p>
    </aside></div>}
  </div>
}
