import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppImage } from '@/components/AppImage'
import { Button, Chip, Field, Input, LiveMessage, Segmented, Select, Textarea } from '@/components/ui'
import { Notice } from '@/components/ui/Feedback'
import { restaurantNameFor, titleFor } from '@/lib/contentDisplay'
import { BRAND_NAMES, tagsForItem } from '@/lib/generationSlots'
import { EDIT_NOTE_LIMIT, EDIT_OPTIONS, buildImagePrompt, editInstruction, editLabel, restaurantStyleFor, type EditOptionId } from '@/lib/imageRequest'
import { providerFor } from '@/lib/imageProvider'
import { findConflicts, resolveConflicts, type Conflict } from '@/lib/photoBrief'
import { restaurantNames } from '@/lib/restaurantNames'
import { activeStudioPresets, compileStudioPrompt, studioFormFor } from '@/lib/studioPrompt'
import { assetRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { adoptAsset, useAssets } from '@/state/assetStore'
import { useContentItems } from '@/state/contentStore'
import { AssetPicker } from '@/components/AssetPicker'
import { UploadDialog } from '@/components/UploadDialog'
import { BrandLeakError, adoptVariant, discardRun, getJobs, jobById, retryMissingVariant, startRun, useGenerationJobs } from '@/state/generationStore'
import { VARIANTS_PER_RUN } from '@/models/generation'
import { ExamplePhotos } from './ExamplePhotos'
import './imageGenerator.css'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
type DishType = Dish['kind']
type Round = { runId: string; label: string; /** What the creator asked to change, shown with the round it produced. */ comment?: string; /** What the dish said when these options were made. */ basis?: string; /** The option this round was edited from, so the edit can be compared and undone. */ parent?: string }
const isDish = (item: ContentItem): item is Dish => item.kind !== 'restaurant'
const TYPES: { value: DishType; label: string }[] = [{ value: 'recipe', label: 'Recipe' }, { value: 'hack', label: 'Fast hack' }]
/** Bring the next step into view once it exists, so a one-column layout does not leave it below the fold. */
function reveal(element: HTMLElement | null) {
  if (!element?.scrollIntoView) return
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
}

const STEPS = ['Describe', 'Pick one', 'Refine and use'] as const
const unique = (values: string[]) => [...new Set(values.map(value => value.trim()).filter(Boolean))]

/**
 * One image generator, two ways in.
 *
 * - **For an existing dish** (or a dish passed in): pick Recipe or Fast hack,
 *   pick the dish, and edit the preset prompt built from its details.
 * - **Start with an idea**: pick the restaurant and the type, then paste a prompt.
 *
 * Both give four images to choose from. Picking one opens targeted edits: tap
 * what to change, add a short note, and four new options are made from the
 * selected image. Each round is kept as a version, so the choice can go back to
 * an earlier one. There is no conversation: the page never replies in prose.
 */
import { compileRequest, requestProblems } from '@/lib/briefCompiler'
import { keepConcept } from '@/lib/concepts'
import { dishFactsFor } from './dishFacts'

/** Narrower than this looks soft on the detail page. */
const MIN_PHOTO_WIDTH = 800

export function ImageGenerator({ lockedItem, onUse }: {
  /** A dish chosen elsewhere (the creator's Image step): the way in is fixed. */
  lockedItem?: Dish
  /** Called with the chosen image. Return a message to show, or throw to report a problem. */
  onUse?: (ref: string, dish?: Dish) => string | void | Promise<string | void>
}) {
  const id = useId()
  const provider = providerFor()
  const items = useContentItems()
  const assets = useAssets()
  const jobs = useGenerationJobs()
  const [mode, setMode] = useState<'dish' | 'prompt'>('dish')
  const [type, setType] = useState<DishType>(lockedItem?.kind ?? 'recipe')
  const [dishId, setDishId] = useState(lockedItem?.id ?? '')
  const [restaurantPick, setRestaurantPick] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [edited, setEdited] = useState<string | null>(null)
  const [rounds, setRounds] = useState<Round[]>([])
  /** An optional photo to match in idea mode, and what it is for. */
  const [reference, setReference] = useState<{ id: string; role: 'food' | 'packaging' } | null>(null)
  const [referenceRole, setReferenceRole] = useState<'food' | 'packaging'>('food')
  const [pickingReference, setPickingReference] = useState<'library' | 'upload' | null>(null)
  const [selected, setSelected] = useState('')
  const [alt, setAlt] = useState('')
  const [chips, setChips] = useState<EditOptionId[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [demo, setDemo] = useState(false)
  const [texture, setTexture] = useState('')
  const [slow, setSlow] = useState(false)
  /** The dish revision the chosen photo was picked against. */
  const pickedAt = useRef('')
  /** A run for a saved dish keeps going when the creator leaves; it can be found again. */
  const keepRunning = useRef(false)
  const [conflicts, setConflicts] = useState<{ source: 'prompt' | 'note' | 'reason'; list: Conflict[]; text: string } | null>(null)
  const runs = useRef<string[]>([])
  const request = useRef<AbortController | null>(null)
  const mounted = useRef(false)
  const resultsEnd = useRef<HTMLDivElement | null>(null)
  const selectedPanel = useRef<HTMLElement | null>(null)

  const dishes = items.filter(isDish)
  const dish = mode === 'dish' ? lockedItem ?? dishes.find(candidate => candidate.id === dishId) : undefined
  const kind: DishType = dish?.kind ?? type
  const restaurant = restaurantPick ?? (dish ? restaurantNameFor(dish) ?? '' : '')
  const name = dish ? titleFor(dish).trim() : ''
  const restaurantOptions = [...new Set([restaurant, ...restaurantNames(items), ...activeStudioPresets().map(preset => preset.name)].filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const restaurantRequired = kind === 'hack' || mode === 'prompt'

  const details = dish ? unique([dish.payload.description, ...(dish.kind === 'recipe' ? dish.payload.ingredients : dish.payload.orderScript)]).map(line => line.replace(/[.\s]+$/, '')) : []
  const compiled = compileStudioPrompt({ mealType: kind === 'hack' ? 'fast-hack' : 'recipe', form: studioFormFor(name), pizzaAngle: 'overhead', name, count: '', modifications: details, sauces: '', preset: restaurant, useRestaurantStyle: mode === 'prompt' ? false : kind === 'recipe' && !!restaurant, fixes: [], fixNote: '' })
  const promptText = mode === 'prompt' ? pasted : dish ? edited ?? compiled.positive : ''
  const style = mode === 'prompt' ? restaurantStyleFor(restaurant) : ''
  const soupQuestion = mode === 'dish' && /soup/i.test(name) && !/smooth|chunky|blend/i.test(details.join(' '))
  const textureLine = soupQuestion && texture ? `Show the soup ${texture}.` : ''
  const edit = editInstruction(chips, note)

  const variantsOf = (round: Round) => (jobs.find(job => job.id === round.runId)?.variantIds ?? []).filter(variantId => assets.some(asset => asset.id === variantId))
  const option = assets.find(asset => asset.id === selected)
  const selectedJob = jobs.find(job => rounds.some(round => round.runId === job.id) && job.variantIds.includes(selected))
  const selectedRound = rounds.find(round => variantsOf(round).includes(selected))
  const parentId = selectedRound?.parent && assets.some(asset => asset.id === selectedRound.parent) ? selectedRound.parent : ''
  /** The dish as the photos see it: its name and details. Used to tell when a set was made from an earlier version. */
  const dishBasis = mode === 'dish' ? JSON.stringify([name, details]) : ''
  const referenceUsed = mode === 'prompt' ? reference : null
  const stale = !!selectedRound?.basis && selectedRound.basis !== dishBasis
  const simulated = option?.imageSource.kind === 'generated' && option.imageSource.model === 'mock'
  const ready = mode === 'dish' ? !!dish && (kind !== 'hack' || !!restaurant) : !!restaurant && pasted.trim().length > 0
  const missing = mode === 'dish' ? (!dish ? 'Choose a dish to continue.' : kind === 'hack' && !restaurant ? 'Choose the restaurant for this fast hack.' : '') : !restaurant ? 'Choose a restaurant to continue.' : !pasted.trim() ? 'Paste a prompt to continue.' : ''

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (!keepRunning.current) request.current?.abort()
      // A set made for a dish stays so it can be reopened; a set with no dish has nowhere to come back to.
      for (const runId of runs.current) { const job = jobById(runId); if (job?.status === 'ready' && !job.itemId) void discardRun(runId) }
    }
  }, [])

  /** Bring back this dish's unused option sets from earlier, newest first. */
  useEffect(() => {
    if (mode !== 'dish' || !dish) return
    setRounds(previous => {
      const kept = previous.filter(round => jobById(round.runId)?.itemId === dish.id)
      const have = new Set(kept.map(round => round.runId))
      const earlier = getJobs()
        .filter(job => job.itemId === dish.id && job.status === 'ready' && job.variantIds.length > 0 && !have.has(job.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(job => ({ runId: job.id, label: `Earlier options · ${new Date(job.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` }))
      return [...kept, ...earlier]
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, dish?.id])

  useEffect(() => {
    if (!generating) { setSlow(false); return }
    const timer = window.setTimeout(() => setSlow(true), 10_000)
    return () => window.clearTimeout(timer)
  }, [generating])

  useEffect(() => { if (rounds.length) reveal(resultsEnd.current) }, [rounds.length])
  useEffect(() => { if (selected) reveal(selectedPanel.current) }, [selected])

  const dishFacts = {
    name,
    ingredients: dish ? (dish.kind === 'recipe' ? dish.payload.ingredients : dish.payload.orderScript).map(line => line.toLowerCase()) : [],
    camera: kind === 'hack' ? 'eye_level' as const : 'overhead' as const,
    hasPackagingReference: !!restaurantStyleFor(restaurant),
  }
  /** Only what the creator wrote is checked: lines of the preset prompt are the rulebook's own. */
  const authored = (text: string) => mode === 'dish' && dish ? text.split('\n').filter(line => !compiled.positive.split('\n').includes(line)).join('\n') : text
  /** Read the creator's wording against the rulebook. A clash is shown first and nothing is sent. */
  function checkRules(text: string, source: 'prompt' | 'note' | 'reason'): boolean {
    const list = findConflicts(authored(text), dishFacts)
    if (list.length === 0) { setConflicts(null); return true }
    setConflicts({ source, list, text })
    return false
  }
  function keepCompatible() {
    if (!conflicts) return
    const fixed = resolveConflicts(conflicts.text, conflicts.list)
    if (conflicts.source === 'note') setNote(fixed)
    else if (conflicts.source === 'reason') setReason(fixed)
    else if (mode === 'prompt') setPasted(fixed)
    else setEdited(fixed)
    setConflicts(null)
  }

  async function generate(label: string, editText = '', referenceId = '', comment = '', different = ''): Promise<boolean> {
    if (!provider.billable || request.current || !ready) return false
    if (!checkRules(editText ? note : promptText, editText ? 'note' : 'prompt')) return false
    if (different && !checkRules(different, 'reason')) return false
    const controller = new AbortController()
    const brief = compileRequest({ facts: dishFacts, kind, revision: dish ? `${dish.id}@${dish.updatedAt}` : null, fallbackName: pasted.trim().slice(0, 80), preferences: editText ? [editLabel(chips, note)] : different ? [different] : [], referenceIds: referenceId ? [referenceId] : referenceUsed ? [referenceUsed.id] : [], parentId: referenceId || undefined })
    const problems = requestProblems(brief)
    if (problems.length) { setError(problems[0]); return false }
    keepRunning.current = !!dish
    request.current = controller
    setBusy(true)
    setGenerating(true)
    setError('')
    setDone('')
    try {
      const runId = await startRun({
        brief,
        itemId: dish?.id, kind, template: kind,
        slots: { dish: name, form: studioFormFor(name), camera: compiled.camera },
        prompt: buildImagePrompt({ prompt: [(referenceUsed ? `${promptText} ${referenceUsed.role === 'food' ? 'Match the food shown in the reference image.' : 'Match the packaging shown in the reference image.'}` : promptText), different && `Make this set different: ${different}`, textureLine].filter(Boolean).join(' '), edit: editText, style, negative: compiled.negative }),
        brandNames: [...new Set([...BRAND_NAMES, ...activeStudioPresets().map(preset => preset.name)])],
        tags: dish ? tagsForItem(dish) : unique([kind, restaurant]),
        createdBy: dish?.author ?? 'admin.user',
        ...(referenceId ? { referenceIds: [referenceId] } : referenceUsed ? { referenceIds: [referenceUsed.id] } : {}),
      }, controller.signal)
      if (controller.signal.aborted || (!mounted.current && !dish)) {
        if (jobById(runId)?.status === 'ready') await discardRun(runId)
        return false
      }
      if (!mounted.current) return true
      runs.current = [...runs.current, runId]
      setRounds(previous => [{ runId, label, basis: dishBasis, ...(comment ? { comment } : {}), ...(referenceId ? { parent: referenceId } : {}) }, ...previous])
      setSelected('')
      return true
    } catch (problem) {
      if (mounted.current && !controller.signal.aborted) setError(problem instanceof BrandLeakError || (problem instanceof Error && /already being made|limit of/.test(problem.message)) ? problem.message : 'Could not generate images. Try again or choose a photo from the library.')
      return false
    } finally {
      request.current = null
      if (mounted.current) { setBusy(false); setGenerating(false) }
    }
  }

  const [retrying, setRetrying] = useState('')
  const [newSetOpen, setNewSetOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [attachFailed, setAttachFailed] = useState(false)
  async function tryNewSet() {
    const why = reason.trim()
    if (!why) return
    if (await generate(`New options ${rounds.length + 1}`, '', '', why, why) && mounted.current) { setReason(''); setNewSetOpen(false) }
  }
  const [comparing, setComparing] = useState(false)
  async function retrySlot(round: Round) {
    if (retrying || busy) return
    setRetrying(round.runId)
    setError('')
    try { await retryMissingVariant(round.runId) }
    catch (problem) { if (mounted.current) setError(problem instanceof Error && problem.message ? problem.message : 'Could not make this option. Try again.') }
    finally { if (mounted.current) setRetrying('') }
  }

  async function applyEdit() {
    if (!edit || !selected) return
    if (await generate(`Edit ${rounds.length}: ${editLabel(chips, note)}`, edit, selected, editLabel(chips, note)) && mounted.current) { setChips([]); setNote('') }
  }

  async function finish() {
    if (!option || simulated || !alt.trim() || busy || !selectedJob) return
    setBusy(true)
    setError('')
    const concept = mode === 'prompt' && !lockedItem
    if (mode === 'prompt' && lockedItem) {
      const clashes = findConflicts(pasted, dishFactsFor(lockedItem))
      if (clashes.length) { setError(`Check this against the dish first. ${clashes.map(clash => clash.message).join(' ')}`); setBusy(false); return }
    }
    try {
      adoptAsset(option.id, alt.trim())
      if (concept) {
        keepConcept(option.id, pasted.trim())
        if (selectedJob.status === 'ready') await adoptVariant(selectedJob.id, option.id)
        if (mounted.current) setDone('Kept as a private concept. Link it to a dish when you are ready.')
        return
      }
      // Attach before clearing the other options: if attaching fails, nothing is lost.
      const message = await onUse?.(assetRef(option.id), dish && { ...dish, updatedAt: pickedAt.current || dish.updatedAt })
      if (selectedJob.status === 'ready') await adoptVariant(selectedJob.id, option.id)
      setAttachFailed(false)
      if (mounted.current) setDone(message || (mode === 'prompt' && !onUse ? 'Saved to the media library.' : 'Image chosen.'))
    } catch (problem) { if (mounted.current) { setAttachFailed(true); setError(`${problem instanceof Error && problem.message ? problem.message : 'Could not attach this photo.'} Your choice is kept, so you can try attaching again without making new images.`) } }
    finally { if (mounted.current) setBusy(false) }
  }

  const choose = (variantId: string) => { pickedAt.current = dish?.updatedAt ?? ''; setComparing(false); setAttachFailed(false); setSelected(variantId); setDone(''); setAlt(previous => previous || name || pasted.trim().slice(0, 80)) }
  const toggleChip = (chip: EditOptionId) => setChips(previous => previous.includes(chip) ? previous.filter(entry => entry !== chip) : [...previous, chip])
  const changeType = (next: DishType) => { setType(next); if (dish && dish.kind !== next) { setDishId(''); setSelected('') } }
  const useExample = async (ref: string) => {
    try { const message = await onUse?.(ref, dish); setDone(message || 'Image chosen.'); setError('') } catch (problem) { setError(problem instanceof Error ? problem.message : 'Could not use this photo.') }
  }
  const withoutService = !provider.billable

  const stage = option && !simulated ? 3 : rounds.length || demo ? 2 : 1

  return <div className="ig">
    <ol className="ig-rail" aria-label="Progress">
      {STEPS.map((label, position) => <li key={label} data-state={position + 1 < stage ? 'done' : position + 1 === stage ? 'active' : 'todo'} aria-current={position + 1 === stage ? 'step' : undefined}><span className="ig-rail-dot" aria-hidden>{position + 1 < stage ? '✓' : position + 1}</span>{label}</li>)}
    </ol>
    <section className="ig-setup" aria-labelledby={id + '-setup'}>
      <div><h3 id={id + '-setup'}>{lockedItem ? 'Describe the image' : 'Set up the image'}</h3><p>{mode === 'dish' ? 'Choose the dish, check the prompt, and generate four options.' : 'Choose the restaurant, paste your prompt, and generate four options.'}</p></div>
      {!lockedItem && <Segmented label="How do you want to start?" value={mode} onChange={next => { setMode(next); setError(''); setDone('') }} options={[{ value: 'dish', label: 'For an existing dish' }, { value: 'prompt', label: 'Start with an idea' }]} />}
      {mode === 'dish' ? <>
        {!lockedItem && <Field label="Type"><Segmented label="Type" value={kind} onChange={changeType} options={TYPES} /></Field>}
        {lockedItem ? <div className="ig-dish"><span>YOUR DISH</span><strong>{name || 'Your dish'}</strong><p>{kind === 'hack' ? 'Fast hack' : 'Recipe'}</p></div>
          : <Field label="Dish" htmlFor={id + '-dish'}>
            <Select id={id + '-dish'} value={dishId} onChange={event => { setDishId(event.target.value); setRestaurantPick(null); setSelected(''); setDone('') }}>
              <option value="">{kind === 'hack' ? 'Choose a fast hack' : 'Choose a recipe'}</option>
              {dishes.filter(candidate => candidate.kind === kind).map(candidate => <option key={candidate.id} value={candidate.id}>{titleFor(candidate) || 'Untitled draft'}</option>)}
            </Select>
          </Field>}
      </> : <Field label="Type"><Segmented label="Type" value={type} onChange={changeType} options={TYPES} /></Field>}
      <Field label="Restaurant" htmlFor={id + '-restaurant'} hint={restaurantRequired ? 'Its packaging style is applied.' : 'Optional. Leave empty for home cooking.'}>
        <Select id={id + '-restaurant'} value={restaurant} disabled={busy} onChange={event => setRestaurantPick(event.target.value)}>
          <option value="">{restaurantRequired ? 'Choose a restaurant' : 'No restaurant · home cooking'}</option>
          {restaurantOptions.map(entry => <option key={entry} value={entry}>{entry}</option>)}
        </Select>
      </Field>
      {mode === 'dish' && dish && <div className="ig-setup-line" aria-label="Photo setup">
        <span><strong>Photo setup</strong> {[name, compiled.camera === 'side' ? 'Eye level' : 'Overhead', 'White background', kind === 'hack' ? (restaurant ? `${restaurant} packaging` : 'Clear packaging') : 'White bowl'].join(' · ')}</span>
        {edited === null && <Button variant="ghost" size="sm" onClick={() => setEdited(compiled.positive)}>Change setup</Button>}
      </div>}
      {mode === 'dish' && <Field label="Prompt" hint={edited === null ? 'Built from the dish details. Switch to Custom to change it.' : 'Your own version. Switch back to Preset to use the built one.'}>
        <Segmented label="Prompt" value={edited === null ? 'preset' : 'custom'} onChange={next => setEdited(next === 'custom' ? compiled.positive : null)} options={[{ value: 'preset', label: 'Preset prompt' }, { value: 'custom', label: 'Custom prompt' }]} />
      </Field>}
      <div className="ig-prompt" data-custom={mode === 'dish' && edited !== null ? true : undefined}>
        <div className="ig-prompt-tag">{mode === 'prompt' ? 'Your prompt' : edited === null ? 'Preset · from your dish' : 'Custom · edited by you'}</div>
        <Textarea id={id + '-prompt'} aria-label="Prompt" rows={mode === 'dish' ? 7 : 6} value={promptText} readOnly={mode === 'dish' && edited === null} disabled={busy || (mode === 'dish' && !dish)} onChange={event => mode === 'prompt' ? setPasted(event.target.value) : setEdited(event.target.value)} placeholder={mode === 'prompt' ? 'What would you like the photo to look like? e.g. A cozy bowl of tomato soup with soft light' : 'Choose a dish to see its prompt'} />
        {mode === 'dish' && edited !== null && <Button variant="ghost" size="sm" onClick={() => setEdited(null)}>Reset to the preset prompt</Button>}
      </div>
      {mode === 'prompt' && pasted.trim() && <dl className="ig-brief" aria-label="What will be made">
        <div><dt>Camera</dt><dd>{(dishFacts.camera === 'eye_level') ? 'Eye level' : 'Overhead'}</dd></div>
        <div><dt>Background</dt><dd>White</dd></div>
        <div><dt>Served in</dt><dd>{kind === 'hack' ? (dishFacts.hasPackagingReference ? `${restaurant} packaging` : 'Clear packaging') : 'White bowl or plate'}</dd></div>
        <div><dt>Restaurant</dt><dd>{restaurant || 'Not chosen'}</dd></div>
      </dl>}
      {soupQuestion && <Field label="Should this soup look smooth or chunky?" hint="Asked only because the recipe does not say.">
        <Segmented label="Soup texture" value={texture} onChange={setTexture} options={[{ value: 'smooth', label: 'Smooth' }, { value: 'chunky', label: 'Chunky' }]} />
      </Field>}
      {mode === 'prompt' && <div className="ig-reference">
        <div><strong>Reference photo</strong> <span className="ig-muted">Optional. Add one only if it helps.</span></div>
        {reference
          ? <div className="ig-reference-row">
              <AppImage src={assetRef(reference.id)} alt="Reference photo" className="ig-reference-thumb" />
              <span>{reference.role === 'food' ? 'Match the food' : 'Match the packaging'}</span>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setReference(null)}>Remove</Button>
            </div>
          : <>
              <Segmented label="What should it match?" value={referenceRole} onChange={setReferenceRole} options={[{ value: 'food', label: 'Match the food' }, { value: 'packaging', label: 'Match the packaging' }]} />
              <div className="ig-actions"><Button size="sm" variant="secondary" disabled={busy} onClick={() => setPickingReference('library')}>Choose from library</Button><Button size="sm" variant="secondary" disabled={busy} onClick={() => setPickingReference('upload')}>Upload a photo</Button></div>
            </>}
      </div>}
      {pickingReference === 'library' && <AssetPicker kind={kind} mode="reference" onPickAsset={asset => { setReference({ id: asset.id, role: referenceRole }); setPickingReference(null) }} onClose={() => setPickingReference(null)} />}
      {pickingReference === 'upload' && <UploadDialog title="Upload a reference photo" tags={unique([kind, restaurant])} onSaved={asset => { setReference({ id: asset.id, role: referenceRole }); setPickingReference(null) }} onClose={() => setPickingReference(null)} />}
      <p className="ig-muted">Brand-free house rules (no text, logos or shadows) are added automatically.{style && ' This restaurant’s packaging style is added too.'}</p>
      {missing && <p className="ig-muted" role="note">{missing}</p>}
      {conflicts && <Notice tone="warning">
        <div className="ig-conflict">
          {conflicts.list.map(conflict => <p key={conflict.kind + conflict.found}>{conflict.message}</p>)}
          <p className="ig-muted">Nothing has been sent, so there is no charge.</p>
          <div className="ig-actions">
            <Button size="sm" onClick={keepCompatible}>{conflicts.list.length === 1 ? conflicts.list[0].keepLabel : 'Keep the compatible parts'}</Button>
            <Button size="sm" variant="secondary" onClick={() => setConflicts(null)}>Edit my idea</Button>
          </div>
        </div>
      </Notice>}
      <div className="ig-actions">
        <Button variant={option ? 'secondary' : 'primary'} onClick={() => void generate(rounds.length ? `New options ${rounds.length + 1}` : 'First options')} loading={generating} loadingLabel="Generating…" disabled={withoutService || busy || !ready}>{rounds.length ? 'Generate new options' : 'Generate 4 images'}</Button>
        {withoutService && dish && <Button variant="secondary" onClick={() => setDemo(true)}>Browse library photos</Button>}
        {generating && <Button variant="ghost" onClick={() => { request.current?.abort(); setError('Cancelled. Work already under way may still finish. You can try again.') }}>Cancel generation</Button>}
      </div>
      {withoutService && <Notice tone="info">Image generation is unavailable right now. You can pick an existing photo from the library instead. Library photos are not made for this dish.</Notice>}
    </section>

    <section className="ig-results" aria-label="Image options" aria-live="polite">
      <div ref={resultsEnd} className="ig-anchor" />
      {rounds.length === 0 && !demo && !generating && <div className="ig-empty"><div className="ig-ghosts" aria-hidden>{[0, 1, 2, 3].map(n => <span key={n} />)}</div><strong>Your four options will appear here.</strong><p>Pick one to use it, or ask for a targeted edit.</p></div>}
      {generating && <div className="ig-round" aria-hidden><h3>Making four options…<small>This can take a moment</small></h3><div className="ig-grid">{[0, 1, 2, 3].map(n => <span key={n} className="ig-skeleton" />)}</div></div>}
      {rounds.map((round, index) => <div key={round.runId} className="ig-round" role="group" aria-label={round.label}>
        <h3>{round.label}{index === 0 && <small>Pick the closest one</small>}</h3>
        {round.comment && <p className="ig-comment"><span aria-hidden>“</span>{round.comment}<span aria-hidden>”</span></p>}
        <div className="ig-grid">
          {variantsOf(round).map((variantId, index) => <Button variant="plain" key={variantId} aria-label={`${round.label}, option ${index + 1}`} aria-pressed={selected === variantId} disabled={busy} onClick={() => choose(variantId)} className="ig-option">
            <AppImage src={assetRef(variantId)} alt="" className="ig-thumb" /><span className="ig-option-label">Option {index + 1}{selected === variantId && <em>✓ Selected</em>}</span>
          </Button>)}
          {Array.from({ length: Math.max(0, VARIANTS_PER_RUN - variantsOf(round).length) }, (_, slot) => {
            const position = variantsOf(round).length + slot + 1
            return <div key={'missing-' + position} className="ig-option ig-slot-failed" role="group" aria-label={`${round.label}, option ${position} could not be made`}>
              <span className="ig-option-label">Option {position} could not be made</span>
              {slot === 0 && <Button size="sm" variant="secondary" loading={retrying === round.runId} loadingLabel="Retrying…" disabled={busy || (!!retrying && retrying !== round.runId)} onClick={() => void retrySlot(round)}>Retry this option</Button>}
            </div>
          })}
        </div>
        {variantsOf(round).length > 0 && variantsOf(round).length < VARIANTS_PER_RUN && <p className="ig-muted" role="note">{variantsOf(round).length} of {VARIANTS_PER_RUN} ready. The others are kept as they are.</p>}
      </div>)}
      {rounds.length > 0 && !generating && !withoutService && <div className="ig-newset">
        {newSetOpen
          ? <><Field label="What should be different?" htmlFor={id + '-reason'} hint="For example: the four look too alike, or the portion looks small."><Input id={id + '-reason'} value={reason} maxLength={EDIT_NOTE_LIMIT} disabled={busy} onChange={event => setReason(event.target.value)} /></Field>
            <div className="ig-actions"><Button variant="secondary" disabled={busy || !reason.trim() || !ready} onClick={() => void tryNewSet()}>Make 4 new options</Button><Button variant="ghost" onClick={() => setNewSetOpen(false)}>Cancel</Button></div></>
          : <Button variant="ghost" disabled={busy} onClick={() => setNewSetOpen(true)}>None of these work? Try a new set</Button>}
      </div>}
      {option && !simulated && <section ref={selectedPanel} className="ig-block ig-selected" aria-labelledby={id + '-selected'}>
        <h3 id={id + '-selected'}>Selected image<small>Refine it or use it</small></h3>
        <div className="ig-selected-body">
          <div className="ig-preview-col">
            {comparing && parentId
              ? <div className="ig-compare"><figure><AppImage src={assetRef(parentId)} alt="Previous version" className="ig-preview" /><figcaption>Previous</figcaption></figure><figure><AppImage src={assetRef(option.id)} alt={alt || name || 'This version'} className="ig-preview" /><figcaption>This version</figcaption></figure></div>
              : <AppImage src={assetRef(option.id)} alt={alt || name || 'Selected image'} className="ig-preview" />}
            {parentId && <div className="ig-actions">
              <Button size="sm" variant="secondary" aria-pressed={comparing} onClick={() => setComparing(value => !value)}>{comparing ? 'Hide comparison' : 'Compare to previous'}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => choose(parentId)}>Restore previous version</Button>
            </div>}
          </div>
          <div className="ig-edit">
            <div><h4>Ask for a change</h4><p className="ig-muted">Say what to change. Four new options are made from this image, and each comment is kept with its round.</p></div>
            <Field label="Your comment" htmlFor={id + '-note'} hint={`${note.length}/${EDIT_NOTE_LIMIT}`}><Textarea id={id + '-note'} rows={3} value={note} maxLength={EDIT_NOTE_LIMIT} disabled={busy} onChange={event => setNote(event.target.value)} placeholder="e.g. Make the light softer and move the lemon to the left" /></Field>
            <div><p className="ig-muted">Quick ideas</p>
              <div className="ig-chips" role="group" aria-label="Quick edits">
                {EDIT_OPTIONS.map(entry => <Chip key={entry.id} selected={chips.includes(entry.id)} onClick={() => toggleChip(entry.id)}>{entry.label}</Chip>)}
              </div>
            </div>
            <div><Button variant="secondary" onClick={() => void applyEdit()} loading={generating} loadingLabel="Regenerating…" disabled={busy || !edit}>Regenerate with this change</Button></div>
          </div>
        </div>
        {stale && <Notice tone="warning">These photos use an earlier version of this dish. Make new options to match the latest details, or check this one still shows the dish correctly before you use it.</Notice>}
        <div className="ig-crops" role="group" aria-label="How the app will crop this photo">
          <figure><div className="ig-crop ig-crop-card"><AppImage src={assetRef(option.id)} alt="Cropped for the app card" className="ig-crop-img" /></div><figcaption>App card</figcaption></figure>
          <figure><div className="ig-crop ig-crop-detail"><AppImage src={assetRef(option.id)} alt="Cropped for the detail page" className="ig-crop-img" /></div><figcaption>Detail page</figcaption></figure>
          <p className="ig-muted">Check the food and any packaging are not cut off before you use it.</p>
        </div>
        {!!option.width && option.width < MIN_PHOTO_WIDTH && <Notice tone="warning">This image is {option.width}px wide. It may look soft on the detail page; {MIN_PHOTO_WIDTH}px or wider is better.</Notice>}
        <div className="ig-finish">
          <Field label="Image description" htmlFor={id + '-alt'} hint="Read aloud by screen readers. Required."><Input id={id + '-alt'} value={alt} onChange={event => setAlt(event.target.value)} /></Field>
          <Button onClick={() => void finish()} disabled={busy || !alt.trim() || !!done || !selectedJob}>{attachFailed ? 'Retry attaching' : mode === 'prompt' && !lockedItem ? 'Keep as private concept' : onUse ? 'Use this image' : 'Save to library'}</Button>
        </div>
      </section>}
      {demo && dish && <ExamplePhotos dish={dish} hint="Library photos are existing images, not made for this dish, and can’t be edited." onUse={ref => void useExample(ref)} />}
    </section>
    <div className="ig-status">
      {slow && <Notice tone="info">This is taking longer than usual.{dish ? ' You can leave this screen; finished options are kept for a day.' : ''}</Notice>}
      {busy && <LiveMessage as="p" role="status" className="ig-muted">Working on the image…</LiveMessage>}
      {error && <Notice tone="error">{error}</Notice>}
      {done && <Notice tone="success">{done} {mode === 'prompt' && !onUse && <Link to="/media">Open the media library</Link>}</Notice>}
    </div>
  </div>
}
