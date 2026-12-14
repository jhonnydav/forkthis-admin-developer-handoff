import { LiveMessage } from "@/components/ui"
import { Input, Select, Textarea } from "@/components/ui/Field"
import { Button } from "@/components/ui/Button"
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { activeStudioPresets, BASE_NEGATIVES, saveStudioPresetEdits, studioPresetEdits } from '@/lib/studioPrompt'
import { titleFor } from '@/lib/contentDisplay'
import { useContentItems } from '@/state/contentStore'
import { markStudioReview, useStudioReviews } from '@/state/studioReviews'
import { useAssets } from '@/state/assetStore'
import { assetRef, parseImageRef } from '@/models/asset'
import { AppImage } from '@/components/AppImage'
import { UploadDialog } from '@/components/UploadDialog'
import { AppIcons } from '@/theme/icons'
import { StudioNav } from './StudioNav'
import './studioPresets.css'

const lines = (value: string) => [...new Set(value.split('\n').map(line => line.trim()).filter(Boolean))]
const locked = ['Pure white background', 'Shadowless front lighting', 'Camera perspective', 'No logos or text', 'Protein prominence']
export function StudioPresets() {
  const items = useContentItems()
  const reviews = useStudioReviews()
  const assets = useAssets()
  const [edits, setEdits] = useState(studioPresetEdits)
  const [drafts, setDrafts] = useState(activeStudioPresets)
  const [name, setName] = useState(drafts[0].name)
  const [search, setSearch] = useState('')
  const selected = drafts.find(p => p.name === name) ?? drafts[0]
  const [global, setGlobal] = useState(edits.global ?? '')
  const [status, setStatus] = useState('')
  const [dirty, setDirty] = useState<string[]>([])
  const [globalDirty, setGlobalDirty] = useState(false)
  const unsaved = dirty.length > 0 || globalDirty
  const unsavedNote = unsaved ? `Unsaved changes${dirty.length ? ': ' + dirty.join(', ') : ''}` : ''
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])
  const [uploading, setUploading] = useState(false)
  const [flagView, setFlagView] = useState<'open' | 'resolved'>('open')
  const flags = Object.entries(reviews).filter(([, review]) => review.flag && (flagView === 'open' ? review.flagged : !review.flagged && review.flag.resolvedAt))
  const openFlags = Object.values(reviews).filter(review => review.flagged && review.flag).length
  const patch = (key: 'packaging' | 'structure' | 'exclusions' | 'references', value: string | string[]) => {
    setDrafts(prev => prev.map(p => p.name === name ? { ...p, [key]: value } : p))
    setDirty(prev => prev.includes(name) ? prev : [...prev, name])
    setStatus('')
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const changed = drafts.filter(p => p.name === name || dirty.includes(p.name))
    const byName = { ...edits.byName }
    for (const preset of changed) {
      if (!preset.packaging.trim()) { setName(preset.name); setStatus('Enter a packaging rule before saving.'); return }
      const references = lines(preset.references?.join('\n') ?? '')
      if (references.length > 3 || references.some(link => {
        const ref = parseImageRef(link)
        if (ref.kind === 'asset') return !assets.some(asset => asset.id === ref.id && asset.state === 'library')
        try { const url = new URL(link); return url.protocol !== 'https:' || Boolean(url.username || url.password) } catch { return true }
      })) { setName(preset.name); setStatus('Enter up to three valid HTTPS reference links or uploaded library images.'); return }
      byName[preset.name] = { packaging: preset.packaging.trim(), structure: preset.structure.trim(), exclusions: lines(preset.exclusions.join('\n')), references }
    }
    const next = { global: global.trim(), byName }
    if (saveStudioPresetEdits(next)) { setEdits(next); setDirty([]); setGlobalDirty(false); setStatus('Preset rules saved.') }
    else setStatus('Could not save these changes. Try again.')
  }
  return <section className="studio-presets">
    <StudioNav active="presets" />
    <header className="sp-header"><div><p className="sp-eyebrow">Studio / Brand controls</p><h1>Presets &amp; flags</h1><p>Consistent packaging. Fewer corrections. The same house style on every dish.</p></div><a href="#studio-flags-title" className="sp-button"><HugeiconsIcon icon={AppIcons.alert} size={15} aria-hidden />{openFlags} open {openFlags === 1 ? 'issue' : 'issues'}</a></header>
    <section className="sp-guardrails" aria-label="Locked guardrails"><div><HugeiconsIcon icon={AppIcons.locked} size={18} aria-hidden /><span><strong>House style is locked</strong><small>Preset edits add detail; core rules always apply.</small></span></div><ul>{locked.map(rule => <li key={rule}><HugeiconsIcon icon={AppIcons.check} size={12} aria-hidden />{rule}</li>)}</ul></section>
    <div className="sp-layout">
      <aside className="sp-directory" aria-label="Restaurant presets"><h2>Restaurant presets <span>11</span></h2><label className="sp-search"><HugeiconsIcon icon={AppIcons.search} size={15} aria-hidden /><Input unstyled type="search" aria-label="Search presets" placeholder="Find a restaurant…" value={search} onChange={event => setSearch(event.target.value)} /></label><div className="sp-preset-list">{drafts.filter(p => p.name.toLowerCase().includes(search.toLowerCase())).map((p, index) => <Button variant="plain" key={p.name} type="button" aria-pressed={name === p.name} onClick={() => { setName(p.name); setStatus('') }}><span className="sp-preset-number">{String(index + 1).padStart(2, '0')}</span>{p.name}<HugeiconsIcon icon={AppIcons.next} size={13} aria-hidden /></Button>)}{!drafts.some(p => p.name.toLowerCase().includes(search.toLowerCase())) && <p>No matching restaurants.</p>}</div></aside>
      <form onSubmit={save} className="sp-editor">
        <div className="sp-editor-title"><div><span className="sp-eyebrow">Restaurant rules</span><h2>{selected.name}</h2><p>Packaging, structure and references for Fast Hacks.</p></div><label className="sp-select">Restaurant<Select unstyled value={name} onChange={event => { setName(event.target.value); setStatus('') }}>{drafts.map(p => <option key={p.name}>{p.name}</option>)}</Select></label></div>
        <div className="sp-fields">
          <label>Packaging rule<Textarea unstyled aria-label="Packaging rule" name="packaging" value={selected.packaging} onChange={event => patch('packaging', event.target.value)} required maxLength={1000} rows={2} /><small>Always use unbranded packaging. Fast hacks never sit on dinnerware.</small></label>
          <label>Structural rule<Textarea unstyled aria-label="Structural rule" name="structure" value={selected.structure} onChange={event => patch('structure', event.target.value)} maxLength={1000} rows={2} /><small>Describe the layers, arrangement and primary protein.</small></label>
          <label>Preset exclusions <span>One per line</span><Textarea unstyled name="exclusions" value={selected.exclusions.join('\n')} onChange={event => patch('exclusions', event.target.value.split('\n'))} maxLength={3000} rows={3} /></label>
          <section className="sp-references"><div className="sp-section-heading"><div><h3>Reference photos</h3><p>Up to three photos to guide packaging and composition.</p></div><Button variant="plain" type="button" className="sp-button" disabled={(selected.references?.length ?? 0) >= 3} onClick={() => setUploading(true)}><HugeiconsIcon icon={AppIcons.import} size={14} aria-hidden />Upload reference</Button></div>
            {selected.references?.length ? <div className="sp-reference-grid">{selected.references.filter(Boolean).map((ref, index) => <figure key={index}><AppImage src={ref} alt={selected.name + ' reference ' + (index + 1)} /><Button variant="plain" type="button" aria-label={'Remove reference ' + (index + 1)} onClick={() => patch('references', selected.references?.filter((_, i) => i !== index) ?? [])}>×</Button><figcaption>Reference {index + 1}</figcaption></figure>)}</div> : <div className="sp-reference-empty"><HugeiconsIcon icon={AppIcons.media} size={23} aria-hidden /><p>No reference photos yet</p><small>Upload a real menu photo with permission to use it.</small></div>}
            <label className="sp-reference-links">Reference photos <span>HTTPS links or uploaded asset references, one per line</span><Textarea unstyled name="references" value={selected.references?.join('\n') ?? ''} onChange={event => patch('references', event.target.value.split('\n'))} maxLength={3000} rows={2} /></label>
          </section>
          <section className="sp-negatives"><div className="sp-section-heading"><div><h3>Global negative prompt</h3><p>Applies to every restaurant and homemade recipe.</p></div><HugeiconsIcon icon={AppIcons.locked} size={16} aria-hidden /></div><ul className="sp-tokens">{BASE_NEGATIVES.map(token => <li key={token}>{token}<HugeiconsIcon icon={AppIcons.lock} size={10} aria-hidden /></li>)}</ul><label>Additional exclusions <span>One per line</span><Textarea unstyled value={global} onChange={event => { setGlobal(event.target.value); setGlobalDirty(true); setStatus('') }} maxLength={6000} rows={3} placeholder="e.g. plastic cutlery" /></label></section>
        </div>
        <footer className="sp-save"><LiveMessage as="p" role="status">{status || unsavedNote || 'Changes apply to future generations.'}</LiveMessage><Button variant="plain" className="sp-button sp-primary" type="submit">Save preset rules <HugeiconsIcon icon={AppIcons.check} size={15} aria-hidden /></Button></footer>
      </form>
    </div>
    <section className="sp-flags" aria-labelledby="studio-flags-title"><div className="sp-section-heading"><div><h2 id="studio-flags-title">Recurring issues</h2><p>Review captured generation details, tune the rules, then resolve the issue.</p></div><div className="sp-flag-tabs" role="group" aria-label="Flag status"><Button variant="plain" type="button" aria-pressed={flagView === 'open'} onClick={() => setFlagView('open')}>Open {openFlags}</Button><Button variant="plain" type="button" aria-pressed={flagView === 'resolved'} onClick={() => setFlagView('resolved')}>Resolved</Button></div></div>
      {!flags.length ? <div className="sp-flag-empty"><HugeiconsIcon icon={AppIcons.done} size={25} aria-hidden /><h3>{flagView === 'open' ? 'No recurring issues to review' : 'No resolved issues yet'}</h3><p>Issues flagged in Studio appear here with their prompt and seed.</p></div> : <ul className="sp-flag-list">{flags.map(([id, review]) => {
        const item = items.find(i => i.id === id)
        const flag = review.flag!
        return <li key={id}><div className="sp-flag-head"><div><span className="sp-eyebrow">{flag.scope === 'preset' ? flag.preset || 'Restaurant preset' : 'Global negative prompt'}</span><Link to={'/studio/' + encodeURIComponent(id)}>{item ? titleFor(item) : id}</Link></div><Button variant="plain" type="button" className="sp-button" onClick={() => markStudioReview(id, { flagged: flagView !== 'open', flag: { ...flag, resolvedAt: flagView === 'open' ? new Date().toISOString() : undefined } })}>{flagView === 'open' ? 'Resolve issue' : 'Reopen issue'}</Button></div><p>{flag.categories.join(' · ')}</p>{flag.notes && <p className="sp-flag-notes">{flag.notes}</p>}<small>{flag.seed != null ? 'Seed ' + flag.seed : 'Existing photo'}{flag.packaging ? ' · ' + flag.packaging : ''}</small>{flag.prompt && <details><summary>Captured generation metadata</summary><pre>{flag.prompt}</pre></details>}</li>
      })}</ul>}
    </section>
    <p className="production-local"><HugeiconsIcon icon={AppIcons.info} size={15} aria-hidden /> Preset rules and issue resolutions apply to future generations. Saved references can condition the connected generation provider; remote links are visual references.</p>
    {uploading && <UploadDialog title="Upload a preset reference" tags={['hack', selected.name]} onClose={() => setUploading(false)} onSaved={asset => { patch('references', [...lines(selected.references?.join('\n') ?? ''), assetRef(asset.id)].slice(0, 3)); setUploading(false) }} />}
  </section>
}
