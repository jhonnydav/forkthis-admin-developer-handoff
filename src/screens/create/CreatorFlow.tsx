import { estimateIsStale, flagBlocks, publishBlockers } from '@/lib/publishReadiness'
import { ConfirmDialog } from '@/components/ui'
import { Notice } from '@/components/ui/Feedback'
import { LiveMessage, Button, Field, Panel, Textarea, SideSheet } from '@/components/ui'
import { Select } from "@/components/ui/Field"
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'

import { StatusBadge } from '@/components/ui'
import { AppImage } from '@/components/AppImage'
import { ContentCardPreview } from '@/components/ContentCardPreview'
import { AssetPicker } from '@/components/AssetPicker'
import { UploadDialog } from '@/components/UploadDialog'
import { PasteRecipe } from './PasteRecipe'
import { SwitchType } from './SwitchType'
import type { ParsedRecipe } from '@/lib/recipeParse'
import { DishDetailPreview } from './PreviewStep'
import './creatorWorkspace.css'
import { CreatorNutrition } from './CreatorNutrition'
import { OrderBuilder } from './OrderBuilder'
import { IngredientPills } from './IngredientPills'
import { StepEntry } from './StepEntry'
import { tagsForItem } from '@/lib/generationSlots'
import { assetRef } from '@/models/asset'
import { blankItemFor } from '@/lib/blankItem'
import { KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import { imageGapOf } from '@/lib/imageQueue'
import type { ContentItem } from '@/models/content'
import { canRoleDispatch, dispatchContent, getContentItems, useContentItems } from '@/state/contentStore'
import { useAssets } from '@/state/assetStore'
import { useRole } from '@/state/session'
import { useSettings } from '@/state/settingsStore'
import { useStudioReviews } from '@/state/studioReviews'
import { parseImageRef } from '@/models/asset'
import { EditorForm } from '@/screens/editor/forms'
import { focusField, sectionsFor, type FieldState } from '@/screens/editor/sections'
import { LeaveDialog } from '@/screens/editor/LeaveDialog'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
type Step = 'details' | 'ingredients' | 'method' | 'order' | 'benefits' | 'nutrition' | 'photo' | 'preview'
const kinds = { recipes: 'recipe', hacks: 'hack' } as const
const stepsFor = (kind: Dish['kind']): { key: Step; label: string }[] => kind === 'recipe'
  ? [{ key: 'details', label: 'Dish details' }, { key: 'ingredients', label: 'Ingredients' }, { key: 'method', label: 'Method' }, { key: 'nutrition', label: 'Nutrition' }, { key: 'photo', label: 'Image' }, { key: 'preview', label: 'Preview' }]
  : [{ key: 'details', label: 'Dish details' }, { key: 'order', label: 'Order' }, { key: 'benefits', label: 'Benefits' }, { key: 'nutrition', label: 'Nutrition' }, { key: 'photo', label: 'Image' }, { key: 'preview', label: 'Preview' }]
const stepFrom = (query: string | null, kind: Dish['kind']): Step => query === 'review' ? 'preview' : stepsFor(kind).find(step => step.key === query)?.key ?? 'details'
const path = (item: Dish, step: Step = 'details') => `/create/${KIND_ROUTE[item.kind]}/${encodeURIComponent(item.id)}${step === 'details' ? '' : `?step=${step}`}`
const typeLabel = (type: Dish['kind']) => type === 'recipe' ? 'Recipe' : 'Fast hack'
const link = 'font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-focus'

export function CreatorHome() {
  const [params] = useSearchParams()
  const items = useContentItems()
  const drafts = items.filter((item): item is Dish => item.kind !== 'restaurant' && item.status === 'draft')
    .sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className="creator-root creator-start mx-auto grid max-w-5xl gap-6 pb-12">
      <header className="creator-masthead">
        <Link to="/content/recipes">Content library</Link>
        <h1>What are you creating?</h1>
        <p>Pick a format to start.</p>
      </header>
      {params.get('submitted') === '1' && <LiveMessage as="p" role="status" className="rounded-xl border border-border-default bg-surface-card p-3 text-sm font-semibold text-text-primary">Sent for review. Nothing has been published.</LiveMessage>}
      <div className="grid gap-4">
        <nav className="creator-type-grid" aria-label="Content types">
          {([
            { route: 'recipes', label: 'Recipe', hint: 'Share what goes in a dish and how to make it.', image: '07-lemon-herb-salmon', icon: 'recipe' },
            { route: 'hacks', label: 'Fast Hack', hint: 'Show what to order and what to add, remove, or swap.', image: '02-turkey-sandwich', icon: 'hack' },
          ] as const).map(option => (
            <Link to={`/create/${option.route}/new`} aria-label={option.label} className="creator-type-card" key={option.route}>
              <img src={`/img/food-cards-v2/${option.image}-640.webp`} alt="" />
              <span className="creator-type-text">
                <HugeiconsIcon icon={AppIcons[option.icon]} size={22} aria-hidden />
                <strong>{option.label}</strong>
                <small>{option.hint}</small>
              </span>
              <span className="creator-type-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </nav>
      </div>
      {drafts.length > 0 && <details className="creator-resume">
        <summary>Recent drafts <span>{drafts.length}</span></summary>
        {drafts.length ? <ul className="divide-y divide-border-divider rounded-xl border border-border-default bg-surface-card px-4">
          {drafts.slice(0, 5).map(item => <li key={item.id}><Link to={path(item)} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm text-text-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-focus">
            <span className="font-semibold">{titleFor(item) || `Untitled ${typeLabel(item.kind).toLowerCase()}`}</span>
            <span className="shrink-0 text-xs text-text-secondary">{typeLabel(item.kind)}{item.rejectionReason ? ' · Changes requested' : ''} <span aria-hidden>→</span></span>
          </Link></li>)}
        </ul> : null}
        {drafts.length > 5 && <Link className={`${link} mt-3 inline-block text-sm`} to="/content/recipes?status=draft">See more drafts in Content</Link>}
      </details>}
    </div>
  )
}

export function CreatorNewRoute() {
  const { kind, id } = useParams()
  const k = kinds[kind as keyof typeof kinds]
  const items = useContentItems()
  const existing = items.find((item): item is Dish => item.kind !== 'restaurant' && item.kind === k && item.id === id)
  if (!k || (id !== 'new' && !existing)) return <Navigate to="/create" replace />
  return <CreatorEditor key={`${kind}:${id}`} kind={k} existing={existing} />
}

function CreatorEditor({ kind, existing }: { kind: Dish['kind']; existing?: Dish }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const role = useRole()
  const settings = useSettings()
  const items = useContentItems()
  const assets = useAssets()
  const reviews = useStudioReviews()
  const [draft, setDraft] = useState<Dish>(() => {
    if (existing) return existing
    const blank = blankItemFor(kind, role === 'admin' ? 'admin.user' : 'editor.user', settings.defaultCategory) as Dish
    return { ...blank, payload: { ...blank.payload, title: params.get('title') ?? '' } } as Dish
  })
  const fresh = !existing
  const [copyId, setCopyId] = useState('')
  const [saved, setSaved] = useState('')
  const [autosave, setAutosave] = useState<'idle' | 'saving' | 'failed'>('idle')
  const [error, setError] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [sheet, setSheet] = useState<'steps' | 'timing' | 'comparison' | 'orderNotes' | 'checks' | 'photo' | 'card' | 'detail' | 'feedback' | null>(null)
  const [manualField, setManualField] = useState<string | null>(null)
  const [startSheet, setStartSheet] = useState<'paste' | 'existing' | null>(null)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [reviewNote, setReviewNote] = useState('')
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(draft))
  const snapshot = useRef(savedSnapshot)
  const current = useRef(draft)
  const jump = useRef<string | null>(null)
  const steps = stepsFor(kind)
  const step = fresh ? 'details' : stepFrom(params.get('step'), kind)
  const stepIndex = steps.findIndex(entry => entry.key === step)
  const heading = useRef<HTMLHeadingElement>(null)
  const lastStep = useRef(step)
  const [confirmUnpublish, setConfirmUnpublish] = useState(false)
  const dirty = JSON.stringify(draft) !== savedSnapshot
  const isMissingPhoto = imageGapOf(draft, assets) !== null
  const photoRef = parseImageRef(draft.payload.image)
  const photoKey = photoRef.kind === 'asset' ? photoRef.id : photoRef.kind === 'path' ? photoRef.path : undefined
  const photoApproved = !!photoKey && !flagBlocks(draft, reviews[draft.id]) && reviews[draft.id]?.approvedAssetId === photoKey
  const missing = publishBlockers(draft, settings.requiredForPublish, reviews, assets)
  const estimateStale = estimateIsStale(draft)
  const editable = draft.status === 'draft'
  const displayedMissing = attempted
  const fs: FieldState = { required: new Set(), missing: new Set(missing.map(m => m.key)), showMissing: displayedMissing }

  useEffect(() => { current.current = draft }, [draft])
  const blocker = useBlocker(({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && JSON.stringify(current.current) !== snapshot.current)
  useEffect(() => {
    if (!dirty) return
    const guard = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [dirty])
  useEffect(() => { if (!dirty && autosave !== 'idle') setAutosave('idle') }, [dirty, autosave])
  /** Save a moment after the last edit, so leaving at any time loses nothing. A failure keeps the input and offers a retry. */
  useEffect(() => {
    if (fresh || !dirty || !editable || autosave === 'failed') return
    setAutosave('saving')
    const timer = window.setTimeout(() => { setAutosave(save() ? 'idle' : 'failed') }, 1500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, editable, fresh])
  useEffect(() => {
    const pending = jump.current
    if (pending && focusField(pending)) jump.current = null
    else if (step !== lastStep.current && !sheet && !manualField) {
      heading.current?.scrollIntoView?.({ block: 'start' })
      heading.current?.focus({ preventScroll: true })
    }
    lastStep.current = step
  })

  function save(item = draft) {
    if (fresh && !item.payload.title.trim()) {
      setError('Enter a dish name before continuing.')
      if (!startSheet) focusField('title')
      return false
    }
    try {
      const latest = getContentItems().find(record => record.id === item.id)
      if (latest && latest.status !== 'draft') { setError('This item is no longer a draft. Your edits have not replaced it.'); return false }
      const next = { ...item, updatedAt: new Date().toISOString(), ...(fresh ? { payload: { ...item.payload, title: item.payload.title.trim() } } : {}) } as Dish
      dispatchContent({ type: 'save', item: next })
      snapshot.current = JSON.stringify(next)
      setSavedSnapshot(snapshot.current)
      current.current = next
      setDraft(next)
      setError('')
      setSaved('Draft saved.')
      return true
    } catch {
      setError('Could not save this draft. Your edits are still here; try again.')
      return false
    }
  }

  function go(next: Step) {
    if ((fresh || (editable && dirty)) && !save()) return false
    setSheet(null)
    setManualField(null)
    if (fresh || next !== step) navigate(path(draft, next), fresh ? { replace: true } : undefined)
    return true
  }
  /** Which step owns a validation key — where "finish this" should land. */
  function stepForKey(key: string): Step {
    if (key === 'image') return 'photo'
    const def = sectionsFor(kind).find(section => section.keys.includes(key))
    return def?.slug === 'nutrition' ? 'nutrition' : key === 'ingredients' ? 'ingredients' : key === 'steps' ? 'method' : def?.slug === 'order' ? (key === 'whyItWorks' || key === 'goalBenefits' ? 'benefits' : 'order') : 'details'
  }
  function goToProblem(key: string) {
    const destination = stepForKey(key)
    if (!go(destination)) return
    setAttempted(true)
    if (destination === 'nutrition') { setManualField(key); return }
    if (key === 'image') { jump.current = null; return }
    if (key === 'time' || key === 'difficulty') setSheet('timing')
    if (key === 'proTip') setSheet('orderNotes')
    jump.current = key
  }

  function submit() {
    if (!role || !canRoleDispatch(role, 'submit') || missing.length > 0) return
    if (!save()) return
    try {
      dispatchContent({ type: 'submit', id: draft.id })
      const updated = getContentItems().find(item => item.id === draft.id)
      if (updated && updated.kind !== 'restaurant') { snapshot.current = JSON.stringify(updated); setSavedSnapshot(snapshot.current); current.current = updated; setDraft(updated) }
      setSaved('Sent for review. Nothing has been published.')
    } catch {
      setError('Could not send for review. The draft is saved.')
    }
  }

  function transition(action: 'approve' | 'publish' | 'unpublish') {
    if (!role || !canRoleDispatch(role, action) || (action !== 'unpublish' && missing.length)) return
    try {
      dispatchContent({ type: action, id: draft.id })
      const updated = getContentItems().find(item => item.id === draft.id)
      if (updated && updated.kind !== 'restaurant') { snapshot.current = JSON.stringify(updated); setSavedSnapshot(snapshot.current); current.current = updated; setDraft(updated); setSaved(action === 'publish' ? 'Published in this browser.' : action === 'unpublish' ? 'Unpublished in this browser.' : 'Approved and ready to publish.') }
    } catch { setError('This item changed. Refresh and try again.') }
  }
  function reopen() {
    if (!role || !canRoleDispatch(role, 'reopen')) return
    try {
      dispatchContent({ type: 'reopen', id: draft.id })
      const updated = getContentItems().find(item => item.id === draft.id)
      if (updated && updated.kind !== 'restaurant') { snapshot.current = JSON.stringify(updated); setSavedSnapshot(snapshot.current); current.current = updated; setDraft(updated); setSaved('Back in draft. You can edit it now.') }
    } catch { setError('This item changed. Refresh and try again.') }
  }
  function makeDraftCopy() {
    const blank = blankItemFor(kind, role === 'admin' ? 'admin.user' : 'editor.user', settings.defaultCategory)
    const copy = { ...blank, payload: { ...draft.payload, title: `${titleFor(draft)} (copy)` } } as Dish
    if (save(copy)) navigate(path(copy, 'details'))
  }
  function requestChanges() {
    if (!role || !canRoleDispatch(role, 'reject') || !reviewNote.trim()) return
    try {
      dispatchContent({ type: 'reject', id: draft.id, reason: reviewNote.trim() })
      const updated = getContentItems().find(item => item.id === draft.id)
      if (updated && updated.kind !== 'restaurant') { snapshot.current = JSON.stringify(updated); setSavedSnapshot(snapshot.current); current.current = updated; setDraft(updated); setSaved('Returned to draft with feedback.'); setReviewNote(''); setSheet(null) }
    } catch { setError('Could not return this item to draft. Refresh and try again.') }
  }
  function startFromPaste(recipe: ParsedRecipe) {
    if (draft.kind !== 'recipe') return
    const title = draft.payload.title.trim() || recipe.title
    if (!title) { setError('Enter a dish name to start your draft.'); return }
    const next = { ...draft, payload: { ...draft.payload, title, time: recipe.time, ingredients: recipe.ingredients, steps: recipe.steps,
      ...(recipe.servings ? { nutritionInputs: { ingredients: '', servings: recipe.servings } } : {}) } } as Dish
    if (save(next)) navigate(path(next, 'details'), { replace: true })
  }
  function switchType() {
    if (editable && dirty && !save()) return
    const blank = blankItemFor(kind === 'recipe' ? 'hack' : 'recipe', role === 'admin' ? 'admin.user' : 'editor.user', settings.defaultCategory) as Dish
    const { title, description, image, category } = draft.payload
    const next = { ...blank, payload: { ...blank.payload, title, description, image, category } } as Dish
    if (save(next)) navigate(path(next, 'details'))
  }

  const form = (activeSection: string) => <EditorForm draft={draft} setDraft={update => setDraft(prev => update(prev) as Dish)} fs={fs} activeSection={activeSection} guided />
  return (
    <div className="creator-root creator-editor creator-focus" data-step={step} data-fresh={fresh}>
      <header className="creator-focus-header">
        <div className="creator-focus-meta">
          <Link to={fresh ? '/create' : `/content/${KIND_ROUTE[kind]}`}>{fresh ? 'Create content' : 'Content library'}</Link>
          <span aria-hidden="true">/</span>
          <span>{typeLabel(kind)}</span>
          {!fresh && <StatusBadge status={draft.status} />}
        </div>
        <div className="creator-focus-progress">
          <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => setSheet('steps')}>Step {stepIndex + 1} of {steps.length} <span aria-hidden="true">⌄</span></Button>
          <progress max={steps.length} value={stepIndex + 1} aria-label="Creation progress" />
          <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => setSheet('card')}>{step === 'preview' ? 'App preview' : 'Preview'}</Button>
        </div>
        <div className="creator-focus-title">
          <div><h1 ref={heading} tabIndex={-1}>{step === 'details' ? 'Dish details' : step === 'photo' ? 'Create or choose an image' : step === 'preview' ? `Preview your ${kind === 'recipe' ? 'recipe' : 'Fast Hack'}` : steps[stepIndex].label}</h1>
          <p>{fresh ? (kind === 'recipe' ? 'Name the recipe and tell readers what to expect.' : 'Name the hack and pick where to order it.') : titleFor(draft) || 'Untitled draft'}</p></div>
          <div className="creator-header-side" hidden={fresh}>
            <LiveMessage as="p" role="status" className="creator-status" data-dirty={dirty || undefined}>{dirty ? (autosave === 'failed' ? 'Couldn’t save. Try again.' : autosave === 'saving' ? 'Saving…' : 'Unsaved edits') : saved || (editable ? 'Saved' : '')}</LiveMessage>
            {editable && <Button variant="ghost" size="sm" onClick={() => save()}>{autosave === 'failed' ? 'Retry saving' : 'Save draft'}</Button>}
          </div>
        </div>
      </header>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="creator-focus-body" id="creator-panel">
      {!editable && <Notice tone="info">This item is {draft.status === 'in_review' ? 'in review' : draft.status}. Its details are read-only here. {(draft.status === 'approved' || draft.status === 'unpublished') && role && canRoleDispatch(role, 'reopen') && <Button variant="secondary" size="sm" onClick={reopen}>Return to draft to edit</Button>} <Button variant="ghost" onClick={makeDraftCopy}>Create an editable copy</Button></Notice>}
      {step === 'details' && <>
        <fieldset disabled={!editable} className="creator-details grid min-w-0 gap-4 border-0 p-0">
        {form('basics')}
        </fieldset>
        <div className="creator-extra-links">
          {draft.kind === 'recipe' && <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setSheet('timing')}>Timing and difficulty{draft.payload.time ? ` · ${draft.payload.time}` : ' · Not set'}</Button>}
          {fresh ? <>
            {kind === 'recipe' && <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => setStartSheet('paste')}>Paste a recipe instead</Button>}
            <Button variant="ghost" size="sm" aria-haspopup="dialog" onClick={() => { setCopyId(''); setStartSheet('existing') }}>Open an existing dish</Button>
          </> : editable && <SwitchType item={draft} onSwitch={switchType} />}
        </div>
      </>}
      {(step === 'ingredients' || step === 'method') && draft.kind === 'recipe' && <fieldset disabled={!editable} className="border-0 p-0"><Panel as="section" padding="md" className="creator-card">
        <div id={step === 'ingredients' ? 'field-ingredients' : 'field-steps'} className="grid gap-4">
          <div><h2 className="creator-card-title">{step === 'ingredients' ? 'What goes in it?' : 'How is it made?'}</h2><p className="creator-card-hint">{step === 'ingredients' ? 'Search or pick a suggestion, then add the amount you use.' : 'Type a step and press Enter. Each Enter starts the next step.'}</p></div>
          {step === 'ingredients'
            ? <IngredientPills dishName={draft.payload.title} lines={draft.payload.ingredients} onChange={next => setDraft(previous => previous.kind !== 'recipe' ? previous : { ...previous, payload: { ...previous.payload, ingredients: next } })} />
            : <StepEntry steps={draft.payload.steps} onChange={next => setDraft(previous => previous.kind !== 'recipe' ? previous : { ...previous, payload: { ...previous.payload, steps: next } })} />}
        </div>
      </Panel></fieldset>}
      {step === 'order' && draft.kind === 'hack' && <fieldset disabled={!editable} className="creator-details grid min-w-0 gap-3 border-0 p-0">
        <OrderBuilder initialBase={draft.payload.orderBase} initialMods={draft.payload.orderMods} onOrder={(orderBase, orderMods) => setDraft(previous => previous.kind === 'hack' ? { ...previous, payload: { ...previous.payload, orderBase, orderMods } } : previous)} line={draft.payload.orderScript[0] ?? ''} onLine={text => setDraft(previous => previous.kind === 'hack' ? { ...previous, payload: { ...previous.payload, orderScript: [text, ...previous.payload.orderScript.slice(1)] } } : previous)} />
        <div><Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setSheet('orderNotes')}>Extra order instructions and tip</Button></div>
      </fieldset>}
      {step === 'benefits' && <fieldset disabled={!editable} className="creator-details grid min-w-0 gap-3 border-0 p-0">{form('benefits')}
        <div><Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setSheet('comparison')}>Compare with the usual order</Button></div>
      </fieldset>}
      {step === 'nutrition' && <CreatorNutrition disabled={!editable} item={draft} fs={fs} manualField={manualField} onManualClose={() => setManualField(null)} onEditIngredients={() => go('ingredients')} onChange={patch => setDraft(previous => ({ ...previous, payload: { ...previous.payload, ...patch } } as Dish))} />}
      {step === 'photo' && <>
        {editable ? <>
          <section className="creator-image-choice" aria-labelledby="image-choice-title">
            <div className="creator-photo-sample" data-empty={isMissingPhoto}>
              {isMissingPhoto ? <span aria-hidden="true"><HugeiconsIcon icon={AppIcons.camera} size={25} /><i /><i /><i /><i /></span> : <AppImage src={draft.payload.image} alt={titleFor(draft)} />}
            </div>
            <div className="creator-photo-copy">
              <span className="creator-photo-tag">Image Studio</span><h2 id="image-choice-title">{isMissingPhoto ? 'Give your dish a photo' : 'Your current photo'}</h2>
              <p>Your dish details are already filled in. Generate four photos, pick a favorite, and refine it before saving.</p>
              <div className="creator-image-actions"><Button onClick={() => {
                if ((!dirty || save()) && draft.status === 'draft') navigate(`/studio/advanced/${encodeURIComponent(draft.id)}?from=creator`)
              }}><HugeiconsIcon icon={AppIcons.generate} size={17} aria-hidden />Generate an image</Button><Button variant="ghost" aria-haspopup="dialog" onClick={() => setSheet('photo')}>Use an existing photo</Button></div>
            </div>
          </section>
          {libraryOpen && <AssetPicker kind={kind} excludeSimulated onPick={ref => { setDraft(previous => ({ ...previous, payload: { ...previous.payload, image: ref } } as Dish)); setLibraryOpen(false) }} onClose={() => setLibraryOpen(false)} />}
          {uploadOpen && <UploadDialog tags={tagsForItem(draft)} onSaved={asset => { setDraft(previous => ({ ...previous, payload: { ...previous.payload, image: assetRef(asset.id) } } as Dish)); setUploadOpen(false) }} onClose={() => setUploadOpen(false)} />}
        </> : <p className="text-sm text-text-secondary">The current image is shown in the preview.</p>}
      </>}
      {step === 'preview' && <Panel as="section" padding="md" className="creator-card">
        <h2 className="creator-card-title">{missing.length ? `${missing.length} ${missing.length === 1 ? 'item' : 'items'} to finish` : 'Ready for review'}</h2>
        <p className="creator-card-hint">{missing.length ? 'Open the checklist to go straight to any missing detail.' : 'Check how it looks in the app before handing it off.'}</p>
        <div className="creator-extra-links">
          {missing.length > 0 && <Button variant="secondary" aria-haspopup="dialog" onClick={() => setSheet('checks')}>Open checklist</Button>}
          <Button variant="ghost" aria-haspopup="dialog" onClick={() => setSheet('detail')}>Preview detail page</Button>
        </div>
        {draft.rejectionReason && <p className="mt-3 text-sm text-text-secondary">Reviewer feedback: {draft.rejectionReason}</p>}
        {draft.status === 'in_review' && role === 'editor' && <p className="mt-3 text-sm">Waiting for an admin to review.</p>}
      </Panel>}
      </div>
      <footer className="creator-focus-footer">
        <div className="creator-focus-footer-actions">
          {stepIndex > 0 ? <Button variant="ghost" onClick={() => go(steps[stepIndex - 1].key)}>Back</Button> : fresh ? <Button variant="ghost" onClick={() => go('details')}>Save draft</Button> : <span />}
          {stepIndex < steps.length - 1
            ? <Button variant={step === 'photo' && isMissingPhoto ? 'secondary' : 'primary'} onClick={() => go(steps[stepIndex + 1].key)}>{step === 'photo' && isMissingPhoto ? 'Skip photo for now' : `Continue to ${steps[stepIndex + 1].label.toLowerCase()}`}</Button>
            : <div className="creator-final-actions">
              {draft.status === 'draft' && role && canRoleDispatch(role, 'submit') && <Button onClick={submit} disabled={missing.length > 0}>Send for review</Button>}
              {draft.status === 'in_review' && role && canRoleDispatch(role, 'reject') && <Button variant="secondary" aria-haspopup="dialog" onClick={() => setSheet('feedback')}>Request changes</Button>}
              {draft.status === 'in_review' && role && canRoleDispatch(role, 'approve') && <Button onClick={() => transition('approve')} disabled={missing.length > 0}>Approve</Button>}
              {(draft.status === 'approved' || draft.status === 'unpublished') && role && canRoleDispatch(role, 'publish') && <Button onClick={() => transition('publish')} disabled={missing.length > 0}>Publish</Button>}
              {draft.status === 'published' && role && canRoleDispatch(role, 'unpublish') && <Button variant="secondary" onClick={() => setConfirmUnpublish(true)}>Unpublish</Button>}
            </div>}
        </div>
      </footer>
        <SideSheet open={startSheet === 'existing'} onClose={() => setStartSheet(null)} title="Open an existing dish" titleId="creator-existing-title"
          footer={<Button disabled={!copyId} onClick={() => { const source = items.find(item => item.id === copyId && item.kind === kind); if (source && source.kind !== 'restaurant') navigate(path(source)) }}>Open dish</Button>}>
          <Field label="Existing dish"><Select value={copyId} onChange={event => setCopyId(event.target.value)}>
            <option value="">Choose a dish</option>
            {items.filter(item => item.kind === kind).map(item => <option key={item.id} value={item.id}>{titleFor(item) || 'Untitled'}</option>)}
          </Select></Field>
        </SideSheet>
        <SideSheet open={startSheet === 'paste'} onClose={() => setStartSheet(null)} title="Paste a recipe" titleId="creator-paste-title" keepMounted>
          <PasteRecipe onUse={startFromPaste} />
          {error && <Notice tone="error">{error}</Notice>}
        </SideSheet>
      <SideSheet open={sheet === 'steps'} onClose={() => setSheet(null)} title="Creation steps" titleId="creator-steps-title" size="sm">
        <ol className="creator-step-menu">{steps.map((entry, index) => <li key={entry.key}><Button type="button" variant="plain" aria-current={step === entry.key ? 'step' : undefined} onClick={() => go(entry.key)}><span>{index + 1}</span>{entry.label}</Button></li>)}</ol>
      </SideSheet>
      <SideSheet open={sheet === 'timing'} onClose={() => { jump.current = null; setSheet(null) }} title="Timing and difficulty" titleId="creator-timing-title" footer={<Button onClick={() => setSheet(null)}>Done</Button>}>
        <fieldset disabled={!editable} className="min-w-0 border-0 p-0">{form('timing')}</fieldset>
      </SideSheet>
      <SideSheet open={sheet === 'orderNotes' || sheet === 'comparison'} onClose={() => setSheet(null)} title={sheet === 'comparison' ? 'Compare with the usual order' : 'Extra order instructions and tip'} titleId="creator-extra-title" footer={<Button onClick={() => setSheet(null)}>Done</Button>}>
        <fieldset disabled={!editable} className="min-w-0 border-0 p-0">{form(sheet === 'comparison' ? 'comparison' : 'order-notes')}</fieldset>
      </SideSheet>
      <SideSheet open={sheet === 'photo'} onClose={() => setSheet(null)} title="Use an existing photo" titleId="creator-photo-title" size="sm">
        <div className="grid gap-3">
          <Button variant="secondary" onClick={() => { setSheet(null); setLibraryOpen(true) }}>Choose from library</Button>
          <Button variant="secondary" onClick={() => { setSheet(null); setUploadOpen(true) }}>Upload photo</Button>
        </div>
      </SideSheet>
      <SideSheet open={sheet === 'card' || sheet === 'detail'} onClose={() => setSheet(null)} title="App preview" titleId="creator-sheet-title">
        <div className="creator-extra-links !mt-0 mb-4" aria-label="Preview format" role="group">
          <Button variant={sheet === 'card' ? 'primary' : 'secondary'} aria-pressed={sheet === 'card'} onClick={() => setSheet('card')}>App card</Button>
          <Button variant={sheet === 'detail' ? 'primary' : 'secondary'} aria-pressed={sheet === 'detail'} onClick={() => setSheet('detail')}>Detail page</Button>
        </div>
        {sheet === 'detail' ? <DishDetailPreview draft={draft} nutritionStale={estimateStale} /> : <ContentCardPreview item={draft} unknownNutrition />}
        {estimateStale && <p className="mt-3 text-sm text-text-secondary">Nutrition needs updating after your changes.</p>}
        {!isMissingPhoto && <p className="mt-3 text-sm text-text-secondary">{photoApproved ? 'Image approved.' : 'Image selected; review is still needed.'}</p>}
      </SideSheet>
      <SideSheet open={sheet === 'checks'} onClose={() => setSheet(null)} title="Before you send for review" titleId="creator-checks-title">
        <ul className="creator-preview-gaps">{missing.map(gap => <li key={gap.key}><span>{gap.label}</span><Button variant="secondary" aria-label={`Fix ${gap.label}`} onClick={() => goToProblem(gap.key)}>Fix</Button></li>)}</ul>
      </SideSheet>
      <SideSheet open={sheet === 'feedback'} onClose={() => setSheet(null)} title="Request changes" titleId="creator-feedback-title"
        footer={<Button disabled={!reviewNote.trim()} onClick={requestChanges}>Return to draft</Button>}>
        <Field label="What should change?"><Textarea value={reviewNote} onChange={event => setReviewNote(event.target.value)} rows={3} /></Field>
      </SideSheet>
      {confirmUnpublish && <ConfirmDialog title="Unpublish this dish?" confirmLabel="Unpublish" onCancel={() => setConfirmUnpublish(false)} onConfirm={() => { setConfirmUnpublish(false); transition('unpublish') }}>People will no longer see it. You can publish it again later.</ConfirmDialog>}
      {blocker.state === 'blocked' && <LeaveDialog noun={typeLabel(kind).toLowerCase()} onStay={() => blocker.reset?.()}
        onDiscard={() => { snapshot.current = JSON.stringify(current.current); blocker.proceed?.() }}
        onSaveAndLeave={() => { if (save()) blocker.proceed?.() }} />}
    </div>
  )
}
