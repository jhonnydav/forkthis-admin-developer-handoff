import { ConfirmDialog } from '@/components/ui'
import { Notice, EmptyState, LoadingState } from '@/components/ui/Feedback'
import { Dialog } from '@/components/ui/Dialog'

import { LiveMessage } from "@/components/ui"
import { Input, Textarea, Select } from "@/components/ui/Field"
import { Button } from "@/components/ui/Button"
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppImage } from '@/components/AppImage'
import { KIND_ROUTE, restaurantNameFor, titleFor } from '@/lib/contentDisplay'
import { BRAND_NAMES, tagsForItem } from '@/lib/generationSlots'
import { imageGapOf, imageQueue } from '@/lib/imageQueue'
import { providerFor, type StudioOutput } from '@/lib/imageProvider'
import { activeStudioPresets, compileStudioPrompt, studioFormFor, studioPresetKey, STUDIO_PRESETS } from '@/lib/studioPrompt'
import { byteStore } from '@/lib/assetBytes'
import { useAssetUrl } from '@/lib/useAssetUrl'
import { assetRef, parseImageRef, type Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { GenerationJob } from '@/models/generation'
import { adoptAsset, useAssets } from '@/state/assetStore'
import { dispatchContent, useContentItems } from '@/state/contentStore'
import { discardRun, discardRunExcept, jobById, retryMissingVariant, startRun, useGenerationJobs } from '@/state/generationStore'
import { markStudioReview, useStudioReviews } from '@/state/studioReviews'
import { AppIcons } from '@/theme/icons'
import './studioWorkspace.css'
import './studioConversation.css'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
type Form = 'bowl' | 'tall' | 'pizza'
type Angle = 'overhead' | 'side'
type StudioStep = 'brief' | 'pick' | 'refine' | 'review'
const STUDIO_STEPS: { id: StudioStep; label: string }[] = [
  { id: 'brief', label: 'Photo brief' }, { id: 'pick', label: 'Choose a photo' },
  { id: 'refine', label: 'Refine' }, { id: 'review', label: 'Review & save' },
]
type Crop = 'full' | 'square' | 'portrait' | 'wide'
type Candidate = { ref: string; label: string; asset?: Asset; job?: GenerationJob }
const FRAME_RATIOS = { square: 1, portrait: 9 / 16, wide: 16 / 9 } as const
const PURE_WHITE = '#' + 'FFFFFF'
const MODIFICATIONS = ['Bun removed', 'Double protein', 'No mayo', 'No cheese', 'Sauce on side', 'Fries inside sandwich']
const CHECKS = [
  ['white', `Pure ${PURE_WHITE}`, 'No gray seams; a soft shadow may sit beneath the dish'],
  ['logo', 'No logos or text', 'Packaging and surfaces are clean'],
  ['vessel', 'Correct vessel', 'Fast hacks sit directly on unbranded packaging'],
  ['angle', 'Correct angle', 'Matches the camera lock'],
  ['protein', 'Protein prominent', 'Main protein is visually prominent'],
] as const
const FIXES = [
  ['Force pure white', 'white'],
  ['Strict side view', 'Switch to Strict Side View'],
  ['Remove plate', 'Remove Plate Underneath'],
  ['Remove logos or specks', 'Remove Logos / Text / Pepper Specks'],
  ['Emphasize protein', 'Increase Protein Prominence'],
]
const ISSUES = [
  'Wrong container or packaging', 'Background not pure white', 'Wrong camera angle',
  'Unwanted garnish or specks', 'Logo or typography', 'Plate under fast hack', 'Protein not prominent',
]
const PROGRESS = [
  'Applying dish and packaging rules…', 'Locking white background and camera angle…', 'Rendering food imagery…',
]
const cameraText = (angle: Angle) => angle === 'overhead' ? '90° overhead' : '0° eye level'
const localDate = (time: string) => new Date(time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const srcKey = (src: string) => {
  const ref = parseImageRef(src)
  return ref.kind === 'asset' ? ref.id : src
}

type StudioGlyph = 'camera' | 'photo' | 'send' | 'close' | 'sliders' | 'spark' | 'check'
const glyphs: Record<StudioGlyph, React.ReactNode> = {
  camera: <><path d="M4 7h4l2-3h4l2 3h4a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" /><circle cx="12" cy="13" r="3.5" /></>,
  photo: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m3 17 5-5 3 3 4-5 6 7" /></>,
  send: <path d="M12 20V4m-6 6 6-6 6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  sliders: <><path d="M4 7h7m4 0h5M4 17h3m4 0h9" /><circle cx="13" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  spark: <><path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z" /></>,
  check: <path d="m5 12 4 4L19 6" />,
}
function StudioIcon({ kind, size = 18 }: { kind: StudioGlyph; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{glyphs[kind]}</svg>
}
function FormIcon({ form }: { form: Form }) {
  return <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {form === 'bowl' ? <><path d="M2 10h20a10 10 0 0 1-20 0ZM8 21h8M8 7c1-1.2-1-2.6 0-4m4 4c1-1.2-1-2.6 0-4m4 4c1-1.2-1-2.6 0-4" /></> : form === 'tall' ? <path d="M3 10a9 6 0 0 1 18 0Zm1 4 4 1 4-1 4 1 4-1m-17 4h18c0 2-1 3-3 3H6c-2 0-3-1-3-3ZM9 6h.1m5 0h.1" /> : <><path d="M3 4c7-3 14 1 18 7L5 22 3 4Zm1 4c5-2 10 1 13 5" /><circle cx="8" cy="12" r="1" /></>}
  </svg>
}
function composerShortcut(event: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== 'Enter' || (!event.metaKey && !event.ctrlKey) || event.nativeEvent.isComposing || event.repeat) return
  event.preventDefault()
  event.currentTarget.form?.requestSubmit()
}

function ImageVerifier({ src, active, onReady }: { src: string; active: boolean; onReady: (ready: boolean) => void }) {
  const { url } = useAssetUrl(src)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [decoded, setDecoded] = useState<{ url: string; image: HTMLImageElement } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [scanError, setScanError] = useState(false)

  useEffect(() => {
    if (!url) return
    let cancelled = false
    const image = new Image()
    image.onload = () => { if (!cancelled) setDecoded({ url, image }) }
    image.onerror = () => { if (!cancelled) setFailed(url) }
    if (/^https?:/.test(url)) image.crossOrigin = 'anonymous'
    image.src = url
    return () => { cancelled = true }
  }, [url])

  const image = decoded?.url === url ? decoded?.image : undefined
  useEffect(() => { onReady(Boolean(image)) }, [image, onReady])

  useEffect(() => {
    if (!active || !canvas.current || !image) return
    const context = canvas.current.getContext('2d', { willReadFrequently: true })
    if (!context) return
    const width = image.naturalWidth
    const height = image.naturalHeight
    canvas.current.width = width
    canvas.current.height = height
    const frame = requestAnimationFrame(() => {
      try {
        context.drawImage(image, 0, 0)
        const pixels = context.getImageData(0, 0, width, height)
        const values = pixels.data
        const nonWhite = new Uint8Array(width * height)
        for (let i = 0; i < nonWhite.length; i += 1) {
          const offset = i * 4
          nonWhite[i] = values[offset] !== 255 || values[offset + 1] !== 255 || values[offset + 2] !== 255 || values[offset + 3] !== 255 ? 1 : 0
        }
        for (let i = 0; i < nonWhite.length; i += 1) {
          const offset = i * 4
          const x = i % width
          const edge = nonWhite[i] && ((x > 0 && !nonWhite[i - 1]) || (x + 1 < width && !nonWhite[i + 1]) || (i >= width && !nonWhite[i - width]) || (i + width < nonWhite.length && !nonWhite[i + width]))
          values[offset] = edge ? 239 : 254
          values[offset + 1] = edge ? 68 : 226
          values[offset + 2] = edge ? 68 : 226
          values[offset + 3] = nonWhite[i] ? edge ? 220 : 116 : 0
        }
        context.putImageData(pixels, 0, 0)
      } catch {
        setScanError(true)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [active, image])

  if (failed === url && url) return <span className="sw-preview-problem">This image could not be loaded.</span>
  if (!active) return null
  return <>
    <canvas hidden={scanError || !image} className="sw-verifier" ref={canvas} aria-hidden="true" />
    {scanError && <span className="sw-preview-problem">Pixel scanning is unavailable for this image.</span>}
  </>
}

function FlagDialog({ open, preset, close, save }: {
  open: boolean
  preset: string
  close: () => void
  save: (categories: string[], scope: 'preset' | 'global', notes: string) => void
}) {
  const [categories, setCategories] = useState<string[]>([])
  const [scope, setScope] = useState<'preset' | 'global'>('global')
  const [notes, setNotes] = useState('')
  return <Dialog open={open} onDismiss={close} className="sw-dialog" aria-labelledby="sw-flag-title" onClose={close}>
    <form onSubmit={(event) => {
      event.preventDefault()
      if (categories.length) save(categories, scope, notes.trim())
    }}>
      <h2 id="sw-flag-title">Flag recurring issue</h2>
      <p>Save the current image’s generation details for future prompt tuning. This won’t change a preset automatically.</p>
      <fieldset>
        <legend>Issue category</legend>
        {ISSUES.map((issue) => <label key={issue} className="sw-choice">
          <Input unstyled type="checkbox" checked={categories.includes(issue)} onChange={(event) => setCategories(event.target.checked ? [...categories, issue] : categories.filter((value) => value !== issue))} /> {issue}
        </label>)}
      </fieldset>
      <fieldset>
        <legend>Suggested tuning scope</legend>
        <label className="sw-choice"><Input unstyled type="radio" name="sw-flag-scope" checked={scope === 'global'} onChange={() => setScope('global')} /> Global negative prompt</label>
        {preset && <label className="sw-choice"><Input unstyled type="radio" name="sw-flag-scope" checked={scope === 'preset'} onChange={() => setScope('preset')} /> {preset} preset</label>}
      </fieldset>
      <label className="sw-field">Operator notes<Textarea unstyled value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} /></label>
      <div className="sw-actions"><Button variant="plain" type="button" onClick={close}>Cancel</Button><Button variant="plain" type="submit" className="sw-primary" disabled={!categories.length}>Save flag</Button></div>
    </form>
  </Dialog>
}

export function StudioWorkspace() {
  const { dishId } = useParams()
  const [params] = useSearchParams()
  const items = useContentItems()
  const dish = items.find((it): it is Dish => it.kind !== 'restaurant' && it.id === dishId)
  if (!dish) return <EmptyState className="sw-root sw-missing" kind="error" title="Dish not found" description="This item may have been removed from the catalogue." actions={<Link to="/studio">Back to image catalogue</Link>} />
  return <DishWorkspace key={dish.id} dish={dish} fromCreator={params.get('from') === 'creator'} dishes={items.filter((it): it is Dish => it.kind !== 'restaurant')} />
}

function DishWorkspace({ dish, dishes, fromCreator }: { dish: Dish; dishes: Dish[]; fromCreator: boolean }) {
  const assets = useAssets()
  const jobs = useGenerationJobs()
  const reviews = useStudioReviews()
  const provider = providerFor()
  const title = titleFor(dish).trim() || 'Untitled dish'
  const currentReview = reviews[dish.id]
  const attached = dish.payload.image
  const attachedId = attached ? srcKey(attached) : undefined
  const approved = Boolean(currentReview?.approvedAssetId && currentReview.approvedAssetId === attachedId && imageGapOf(dish, assets) === null)
  const remaining = [...dishes.slice(dishes.indexOf(dish) + 1), ...dishes.slice(0, dishes.indexOf(dish))]
  const unfinished = imageQueue(remaining, assets)[0]?.item ?? remaining
    .find((item) => !reviews[item.id]?.approvedAssetId || !item.payload.image || reviews[item.id]?.approvedAssetId !== srcKey(item.payload.image) || reviews[item.id]?.flagged)

  const [mealType, setMealType] = useState<'fast-hack' | 'recipe'>(dish.kind === 'hack' ? 'fast-hack' : 'recipe')
  const [form, setForm] = useState<Form>(() => studioFormFor(title))
  const [pizzaAngle, setPizzaAngle] = useState<Angle>('overhead')
  const [preset, setPreset] = useState(() => STUDIO_PRESETS.find((it) => studioPresetKey(it.name) === studioPresetKey(restaurantNameFor(dish) ?? ''))?.name ?? '')
  const [name, setName] = useState(title === 'Untitled dish' ? '' : title)
  const [count, setCount] = useState('')
  const [modifications, setModifications] = useState<string[]>([])
  const [customModification, setCustomModification] = useState('')
  const [sauces, setSauces] = useState('')
  const [ratio, setRatio] = useState<StudioOutput['ratio']>('1:1')
  const [size, setSize] = useState<StudioOutput['size']>('1K')
  const [visibleIngredients, setVisibleIngredients] = useState(() => (dish.kind === 'recipe' ? dish.payload.ingredients.join(', ') : dish.payload.nutritionEstimate?.ingredients.join(', ') ?? '').slice(0, 500))
  const [exclusions, setExclusions] = useState('')
  const [step, setStep] = useState<StudioStep>('brief')
  const [editRequests, setEditRequests] = useState<{ jobId: string; request: string; from: string }[]>([])
  const [fixNote, setFixNote] = useState('')
  const [shootNote, setShootNote] = useState('')
  const [mobileTools, setMobileTools] = useState(false)
  const [photoRequests, setPhotoRequests] = useState<Record<string, string>>({})
  const [runIds, setRunIds] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [compared, setCompared] = useState<string | null>(null)
  const [crop, setCrop] = useState<Crop>('full')
  const [verify, setVerify] = useState(false)
  const [checked, setChecked] = useState<string[]>([])
  const [alt, setAlt] = useState(title)
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [errorPlace, setErrorPlace] = useState<'brief' | 'edit' | 'review' | 'options'>('brief')
  const [feedback, setFeedback] = useState('')
  const [flagOpen, setFlagOpen] = useState(false)

  const nextRef = useRef<HTMLAnchorElement>(null)
  const filmstrip = useRef<HTMLDivElement>(null)
  const chatHistory = useRef<HTMLOListElement>(null)
  useEffect(() => { if (chatHistory.current) chatHistory.current.scrollTop = chatHistory.current.scrollHeight }, [editRequests.length, step])
  useEffect(() => { if (filmstrip.current) filmstrip.current.scrollLeft = 0 }, [runIds.length, step])
  const moving = useRef(false)
  const showNewBatch = useRef(false)
  useEffect(() => {
    if (!showNewBatch.current || step !== 'pick') return
    showNewBatch.current = false
    const board = document.getElementById('sw-step-pick')
    board?.scrollIntoView?.({ block: 'start' })
    board?.focus({ preventScroll: true })
  }, [runIds.length, step])
  useEffect(() => {
    if (!moving.current) return
    moving.current = false
    if (step !== 'refine') document.getElementById(`sw-step-${step}`)?.focus({ preventScroll: true })
  }, [step])

  const flagButton = useRef<HTMLButtonElement>(null)
  const closeFlag = () => { setFlagOpen(false); requestAnimationFrame(() => flagButton.current?.focus()) }
  const liveRuns = useRef<string[]>([])
  const keptAssets = useRef<Set<string>>(new Set())
  const activeRun = useRef<AbortController | null>(null)
  const mounted = useRef(true)
  const assetMap = useMemo(() => new Map(assets.map((asset) => [asset.id, asset])), [assets])
  const readyRuns = runIds.map((id) => jobs.find((job) => job.id === id)).filter((job): job is GenerationJob => Boolean(job))
  const batches = readyRuns.map((job, index) => ({
    job,
    number: index + 1,
    images: job.variantIds.map((id, option): Candidate => ({ ref: assetRef(id), asset: assetMap.get(id), job, label: `Option ${option + 1}` })).filter((image) => image.asset),
  })).reverse()
  const versions: Candidate[] = batches.flatMap((batch) => batch.images)
  const currentInBatch = versions.some((image) => attached === image.ref)
  if (attached && !currentInBatch) {
    const asset = assetMap.get(srcKey(attached))
    versions.unshift({ ref: attached, asset, label: approved ? 'Approved image' : 'Current image' })
  }
  const candidate = versions.find((image) => image.ref === selected) ?? versions[0]
  const selectedBatch = candidate?.job ? batches.find((batch) => batch.job.id === candidate.job?.id) : undefined
  const comparison = compared && candidate?.ref !== compared ? versions.find((image) => image.ref === compared) : undefined
  const presets = activeStudioPresets()
  const activePreset = mealType === 'fast-hack' ? presets.find((it) => it.name === preset) : undefined
  const input = { mealType, form, pizzaAngle, name, count, modifications, sauces, visibleIngredients, exclusions, preset: activePreset?.name ?? '', fixNote }
  const compiled = compileStudioPrompt({ ...input, fixes: [], fixNote: shootNote })
  const canGenerate = Boolean(provider.id !== 'unconfigured' && name.trim() && (mealType !== 'fast-hack' || activePreset) && !pending && !saving)
  const busy = pending || saving
  const moveTo = (destination: StudioStep) => {
    if (destination !== step) { moving.current = true; setStep(destination) }
    if (destination === 'review') {
      setCompared(null)
      setCrop('full')
      setVerify(false)
    }
  }
  const selectedIsApproved = approved && candidate?.ref === attached
  const activeImageWasMock = candidate?.asset?.imageSource.kind === 'generated' && /^mock$|simulated/i.test(candidate.asset.imageSource.model)
  const status = currentReview?.flagged ? 'Flagged' : selectedIsApproved ? 'Approved' : (candidate && !activeImageWasMock) || currentReview?.inReview ? 'In review' : 'Needs image'
  const canSave = Boolean(candidate && candidate.asset?.whiteEdgeVerified !== false && ready && !busy && alt.trim() && (activeImageWasMock || checked.length === CHECKS.length))

  useEffect(() => {
    mounted.current = true
    const runs = liveRuns.current
    const kept = keptAssets.current
    const cancel = () => activeRun.current?.abort()
    return () => {
      mounted.current = false
      cancel()
      for (const id of runs) {
        if (jobById(id)?.status === 'ready') void discardRunExcept(id, [...kept])
      }
      if (!currentReview?.approvedAssetId && !attached) markStudioReview(dish.id, { inReview: false })
    }
    // Session cleanup deliberately uses the values from entry. Approved/flagged fields are not cleared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dish.id])

  useEffect(() => {
    if (!pending) return
    const timer = window.setInterval(() => setProgress((value) => Math.min(value + 1, PROGRESS.length - 1)), 700)
    return () => window.clearInterval(timer)
  }, [pending])

  const select = (image: Candidate | undefined) => {
    setSelected(image?.ref ?? null)
    setChecked([])
    setReady(false)
    setAlt(image?.asset?.alt || name.trim() || title)
    setFeedback('')
  }

  const generate = async (fixes: string[] = [], note = shootNote, mode: 'create' | 'edit' = 'create') => {
    if (!canGenerate || activeRun.current) return
    const controller = new AbortController()
    const isEdit = mode === 'edit'
    setErrorPlace(isEdit ? 'edit' : 'brief')
    activeRun.current = controller
    setPending(true)
    setProgress(0)
    setError('')
    setFeedback('')
    if (/\b(?:black|dark|colored|coloured|wood|marble|stone)\s+(?:background|backdrop)\b|\b(?:add|show|include|restore)\s+(?:a\s+|the\s+)?(?:brand\s+)?logo\b/i.test(note)) {
      setError('Keep the white background and unbranded packaging. Try changing the lighting, texture, or arrangement instead.')
      setPending(false)
      activeRun.current = null
      return
    }
    const prompt = compileStudioPrompt({ ...input, fixes, fixNote: note })
    const source = isEdit && candidate ? parseImageRef(candidate.ref) : null
    const sourceId = source?.kind === 'asset' ? source.id : null
    const template = mealType === 'fast-hack' ? 'hack' : 'recipe'
    try {
      const jobId = await startRun({
        itemId: dish.id,
        kind: dish.kind,
        template,
        slots: { dish: name, itemCount: count, form, camera: prompt.camera, packaging: activePreset?.packaging ?? 'White ceramic dinnerware', ...(activePreset ? { preset: activePreset.name } : {}), fixes: JSON.stringify([...fixes, ...(note.trim() ? ['Custom fix'] : [])]) },
        prompt: `${prompt.positive}\n\nNegative prompt: ${prompt.negative}`,
        brandNames: [...new Set([...BRAND_NAMES, ...STUDIO_PRESETS.map((it) => it.name)])],
        tags: tagsForItem(dish),
        createdBy: dish.author,
        studio: { mode: mealType, camera: prompt.camera, ratio, size, ...(sourceId ? { edit: true } : {}) },
        referenceIds: [...new Set([...(sourceId ? [sourceId] : []), ...(activePreset?.references ?? []).flatMap(ref => {
          const parsed = parseImageRef(ref)
          return parsed.kind === 'asset' && assetMap.get(parsed.id)?.state === 'library' ? [parsed.id] : []
        })])].slice(0, 3),
      }, controller.signal)
      if (!mounted.current) {
        if (jobById(jobId)?.status === 'ready') await discardRun(jobId)
        return
      }
      liveRuns.current.push(jobId)
      if (!isEdit) {
        showNewBatch.current = true
        setPhotoRequests(previous => ({ ...previous, [jobId]: note.trim() }))
        setShootNote('')
      }
      setRunIds([...liveRuns.current])
      setSelected(assetRef(jobById(jobId)?.variantIds[0] ?? ''))
      setChecked([])
      setReady(false)
      setAlt(name.trim() || title)
      if (provider.billable) markStudioReview(dish.id, { inReview: true })
      if (isEdit && jobById(jobId)?.variantIds.length) {
        setEditRequests((previous) => [...previous, {
          jobId, from: [selectedBatch ? `Batch ${selectedBatch.number}` : '', candidate?.label].filter(Boolean).join(' · '),
          request: note.trim() || fixes.map(command => FIXES.find(([, value]) => value === command)?.[0] ?? command).join(', '),
        }])
        setFixNote('')
      }
      moveTo(isEdit ? 'refine' : 'pick')
    } catch (err) {
      if (!controller.signal.aborted && mounted.current) setError(err instanceof Error ? err.message : 'Generation failed. Please try again.')
    } finally {
      if (activeRun.current === controller) activeRun.current = null
      if (mounted.current) setPending(false)
    }
  }

  const [confirmLive, setConfirmLive] = useState(false)
  const approve = async (confirmed = false) => {
    if (!canSave || !candidate) return
    if (dish.status === 'published' && !activeImageWasMock && !confirmed) { setConfirmLive(true); return }
    setConfirmLive(false)
    setSaving(true)
    setErrorPlace('review')
    setError('')
    try {
      if (candidate.asset) {
        adoptAsset(candidate.asset.id, alt.trim())
        keptAssets.current.add(candidate.asset.id)
      }
      if (activeImageWasMock) {
        setFeedback('Preview image saved to the media library. It was not attached or approved.')
        return
      }
      dispatchContent({ type: 'save', item: { ...dish, updatedAt: new Date().toISOString(), payload: { ...dish.payload, image: candidate.ref } } as Dish })
      markStudioReview(dish.id, { approvedAssetId: srcKey(candidate.ref), flagged: false, inReview: false })
      setFeedback('Approved and saved.')
      requestAnimationFrame(() => nextRef.current?.focus())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This image could not be approved.')
    } finally {
      setSaving(false)
    }
  }

  const flag = (categories: string[], scope: 'preset' | 'global', notes: string) => {
    const source = candidate?.asset?.imageSource
    markStudioReview(dish.id, {
      flagged: true,
      flag: {
        categories,
        scope,
        notes,
        prompt: source?.kind === 'generated' ? source.prompt : candidate?.job?.prompt,
        seed: source?.kind === 'generated' ? source.seed : candidate?.job?.seed,
        preset: candidate?.job ? candidate.job.slots.preset : activePreset?.name,
        imageRef: candidate?.ref,
        packaging: candidate?.job?.slots.packaging ?? activePreset?.packaging ?? 'White ceramic dinnerware',
        createdAt: new Date().toISOString(),
      },
    })
    setFeedback('Flag saved. Find it under Presets & flags.')
    closeFlag()
  }

  const addModification = (mod: string) => {
    const value = mod.trim()
    if (value && !modifications.some((entry) => entry.toLowerCase() === value.toLowerCase())) setModifications([...modifications, value])
    setCustomModification('')
  }
  const versionFixes = (job?: GenerationJob): string[] => {
    if (!job?.slots.fixes) return []
    try { return JSON.parse(job.slots.fixes) as string[] } catch { return [] }
  }
  const previewRatio = candidate?.asset ? candidate.asset.width / candidate.asset.height : (ratio === '1:1' ? 1 : 4 / 5)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || flagOpen || step === 'refine' || step === 'review') return
      const target = event.target
      if (step !== 'pick' || busy || event.metaKey || event.ctrlKey || event.altKey || (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,select')))) return
      if (/^[1-4]$/.test(event.key)) {
        const image = batches[0]?.images[Number(event.key) - 1]
        if (image) { event.preventDefault(); select(image) }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const renderOption = (image: Candidate) => {
    const isSelected = candidate?.ref === image.ref
    const isCompared = compared === image.ref
    return <div className="sw-version" key={image.ref}>
      <Button variant="plain" type="button" disabled={busy} aria-pressed={isSelected} onClick={() => {
        if (!isSelected) {
          if (isCompared) setCompared(candidate?.ref ?? null)
          select(image)
        }
        if (step !== 'refine') moveTo('refine')
      }}>
        <AppImage src={image.ref} alt="" />
        <strong>{image.label}</strong>
        {image.job && picks[image.job.id] === image.ref && <small className="sw-picked">Shortlisted</small>}
      </Button>
      {!isSelected && <Button variant="plain" className="sw-compare-button" type="button" disabled={busy} aria-pressed={isCompared} onClick={() => setCompared(isCompared ? null : image.ref)}>{isCompared ? 'Stop comparing' : 'Compare'}<span className="sr-only"> {image.label}</span></Button>}
    </div>
  }

  const downloadPng = async () => {
    if (!candidate?.asset || candidate.asset.mime !== 'image/png' || activeImageWasMock) return
    try {
      const blob = await byteStore().get(candidate.asset.id)
      if (!blob) throw new Error('The file is no longer available.')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'forkthis-dish') + '-' + candidate.asset.id + '.png'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Could not download this image.')
    }
  }

  const retryOption = async (jobId: string) => {
    if (busy || activeRun.current) return
    const controller = new AbortController()
    activeRun.current = controller
    setPending(true)
    setErrorPlace('options')
    setError('')
    try {
      await retryMissingVariant(jobId, controller.signal)
    } catch (err) {
      if (!controller.signal.aborted && mounted.current) setError(err instanceof Error ? err.message : 'Could not retry this option.')
    } finally {
      if (activeRun.current === controller) activeRun.current = null
      if (mounted.current) setPending(false)
    }
  }

  const renderBatch = ({ job, number, images }: (typeof batches)[number]) => images.length > 0 && <div className="sw-turn" key={job.id}>
    {photoRequests[job.id] && <p className="sw-user-message">{photoRequests[job.id]}</p>}
    <section className="sw-batch" aria-label={`Batch ${number}`}>
    <div className="sw-section-title"><h3>Batch {number} <span>{job.slots.dish}</span></h3><small>{images.length} {images.length === 1 ? 'option' : 'options'} · {localDate(job.createdAt)}</small></div>
    {!photoRequests[job.id] && versionFixes(job).length > 0 && <p className="sw-note">{versionFixes(job).join(', ')}</p>}
    <div className="sw-batch-grid">{images.map(renderOption)}</div>
    {job.status === 'ready' && images.length < 4 && <p className="sw-note">Some options didn’t finish. <Button variant="plain" type="button" disabled={busy} onClick={() => void retryOption(job.id)}>Retry one option</Button></p>}
  </section></div>

  const renderHistory = () => <section className="sw-section sw-history" aria-label="Version history"><div className="sw-section-title"><h3>Image options</h3></div>
          {!batches.length && <p className="sw-note">New options appear here once you generate them.</p>}
          <div ref={filmstrip}>{batches[0] && renderBatch(batches[0])}
          {batches.length > 1 && <details className="sw-details sw-older"><summary>Earlier batches ({batches.length - 1})</summary>{batches.slice(1).map(renderBatch)}</details>}
          {!currentInBatch && attached && <section className="sw-batch" aria-label="Existing image">
            <div className="sw-section-title"><h3>On this dish</h3></div>
            <div className="sw-batch-grid">{versions.filter((image) => !image.job).map(renderOption)}</div>
          </section>}
          </div>
        </section>

  const renderPreview = () => <>
        <details className="sw-preview-tools"><summary>Framing and inspection tools</summary><div className="sw-toolbar">
          <div className="sw-segments" aria-label="Crop guides">
            {([['full', 'Full frame'], ['square', '1:1 Square'], ['portrait', '9:16 Story'], ['wide', '16:9 Banner']] as const).map(([value, label]) =>
              <Button variant="plain" key={value} type="button" aria-pressed={crop === value} onClick={() => setCrop(value)}>{label}</Button>
            )}
          </div>
          <Button variant="plain" type="button" disabled={!candidate || pending} aria-pressed={verify} onClick={() => setVerify(!verify)}><span className="sw-white-swatch" aria-hidden />{PURE_WHITE} verifier</Button>
          {candidate?.job && <Button variant="plain" type="button" disabled={busy} aria-pressed={picks[candidate.job.id] === candidate.ref} onClick={() => {
            if (!candidate.job) return
            const id = candidate.job.id
            setPicks((previous) => ({ ...previous, [id]: previous[id] === candidate.ref ? '' : candidate.ref }))
          }}>{picks[candidate.job.id] === candidate.ref ? 'Shortlisted' : 'Shortlist option'}</Button>}
        </div></details>
        <div className="sw-canvas" id="sw-photo" tabIndex={-1} data-has-photo={Boolean(candidate)} aria-busy={pending}>
          {pending && !candidate ? <LoadingState label={PROGRESS[progress]} /> : <div className={comparison ? 'sw-comparison' : 'sw-preview-wrap'}>
            {comparison && <figure>
              <div className="sw-imageframe" style={{ aspectRatio: comparison.asset ? comparison.asset.width / comparison.asset.height : 4 / 3 }}><AppImage src={comparison.ref} alt={`${title} comparison image`} /></div>
              <figcaption>{comparison.job ? `Batch ${batches.find((batch) => batch.job.id === comparison.job?.id)?.number} · ` : ''}{comparison.label} · Comparison</figcaption>
            </figure>}
            <figure>
              <div className="sw-imageframe" style={{ aspectRatio: previewRatio }}>
                {candidate ? <>
                  <AppImage src={candidate.ref} alt={candidate.asset?.alt || `${title} image preview`} />
                  <ImageVerifier key={candidate.ref} src={candidate.ref} active={verify} onReady={setReady} />
                  {activeImageWasMock && <span className="sw-simulated">Preview</span>}
                </> : <div className="sw-empty">
                  <svg className="sw-safe-zones" viewBox="0 0 400 300" fill="none" aria-hidden><rect x="92" y="42" width="216" height="216" rx="2" /><rect x="28" y="53" width="344" height="194" rx="2" /><path d="M200 27v17m0 212v17M16 150h18m332 0h18" /></svg>
                  <FormIcon form={form} />
                  <strong>Ready for your first shoot</strong>
                  <span>Generate four options from your photo brief.</span>
                  <small>{cameraText(compiled.camera)} · {ratio} · {size}</small>
                </div>}
                {candidate && crop !== 'full' && <div aria-hidden="true" className="sw-crop" style={{ width: `${Math.min(1, FRAME_RATIOS[crop] / previewRatio) * 100}%`, height: `${Math.min(1, previewRatio / FRAME_RATIOS[crop]) * 100}%` }} />}
              </div>
              {candidate && <figcaption>{selectedBatch ? `Batch ${selectedBatch.number} · ` : ''}{candidate.label}{comparison && ' · Selected'}</figcaption>}
            </figure>
          </div>}
        </div>
        {candidate?.asset?.mime === 'image/png' && !activeImageWasMock && !pending && <Button type="button" variant="plain" className="sw-download" onClick={() => void downloadPng()}>Download PNG</Button>}
        {candidate && !pending && candidate.asset?.whiteEdgeVerified === true && <p className="sw-edge-status">Verified white perimeter · #FFFFFF</p>}
        {candidate && !pending && candidate.asset?.whiteEdgeVerified === false && <p className="sw-edge-status sw-edge-warning">The white edge check failed. Choose another image or fix the background before approving.</p>}
        {candidate && !pending && crop !== 'full' && <p className="sw-note">Framing guide only. The original image is unchanged.</p>}
        {candidate && !pending && verify && <p className="sw-note">Pink marks non-white pixels, including the food. Check the space around the dish for shadows and seams.</p>}
  </>

  return <div className="sw-root sw-workspace sw-conversation sw-playground">
      {confirmLive && <ConfirmDialog title="Replace the image on a published item?" confirmLabel="Replace image" onCancel={() => setConfirmLive(false)} onConfirm={() => void approve(true)}>{titleFor(dish)} is published, so the new picture shows straight away.</ConfirmDialog>}
    <header className="sw-header">
      <div className="sw-header-mark" aria-hidden="true"><StudioIcon kind="photo" /></div>
      <div>
        <nav className="sw-breadcrumb" aria-label="Breadcrumb"><Link to={fromCreator ? `/create/${KIND_ROUTE[dish.kind]}/${encodeURIComponent(dish.id)}?step=photo` : "/studio"}>{fromCreator ? "Back to draft" : "Image catalogue"}</Link><span aria-hidden="true">/</span><span>Image Studio</span></nav>
        <h1>{title}</h1>
        <div className="sw-badges"><span className="sw-badge sw-mode">{provider.billable ? 'Live generation' : provider.id === 'unconfigured' ? 'Image provider not connected' : 'Demo mode'}</span><span className="sw-badge">{mealType === 'fast-hack' ? 'Fast Hack' : 'Homemade Recipe'}</span><span className="sw-badge" data-status={status}>{status}</span></div>
      </div>
      <div className="sw-header-actions"><Link to={`/studio/${encodeURIComponent(dish.id)}${fromCreator ? "?from=creator" : ""}`}>Upload or choose a photo</Link><Link to="/presets">Presets &amp; flags</Link>
      {unfinished && selectedIsApproved && !currentReview?.flagged && <Link className="sw-primary" ref={nextRef} to={`/studio/advanced/${encodeURIComponent(unfinished.id)}`}>Next unfinished dish <span aria-hidden="true">→</span></Link>}</div>
    </header>

    <nav className="sw-flow" aria-label="Photo workflow">
      {STUDIO_STEPS.map(({ id, label }, index) => <Button key={id} type="button" variant="plain"
        aria-current={step === id ? 'step' : undefined} disabled={busy || ((id === 'refine' || id === 'review') && !candidate)}
        onClick={() => moveTo(id)}><span>{index + 1}</span><strong>{label}</strong></Button>)}
    </nav>

    <div className="sw-layout" data-step={step} data-mobile-tools={mobileTools}>
      <section className="sw-panel sw-stage" aria-label="Image preview and QA" tabIndex={-1} id={step === 'pick' ? 'sw-step-pick' : undefined}>
        {step === 'review' && <div className="sw-panel-heading sw-board-heading"><div><h2>Ready for a final look?</h2><p>Check the framing, background, and dish details.</p></div></div>}
        {step !== 'review' && batches.length > 0 && renderHistory()}
        {step !== 'review' && !batches.length && step === 'pick' && attached && renderHistory()}
        {step === 'pick' && comparison && renderPreview()}
        {!batches.length && !pending && step !== 'review' && !(step === 'pick' && attached) && <div className="sw-start-shot">
          <span aria-hidden="true"><StudioIcon kind="camera" size={27} /></span><h2>What are we shooting?</h2>
          <p>Describe your shot, then pick from four options.</p>
          {attached && <Button variant="plain" type="button" onClick={() => moveTo('refine')}>Refine current photo</Button>}
        </div>}
        {pending && errorPlace === 'brief' && <div className="sw-start-shot"><LoadingState label={PROGRESS[progress]} /></div>}
        {step === 'review' && renderPreview()}
        {pending && errorPlace === 'options' && <Button className="sw-download" variant="plain" type="button" onClick={() => activeRun.current?.abort()}>Cancel retry</Button>}
        {error && errorPlace === 'options' && <Notice tone="error" className="sw-error">{error}</Notice>}

        {step !== 'review' && <form className="sw-generate" id="sw-step-brief" tabIndex={-1} onSubmit={event => { event.preventDefault(); void generate() }}>
          <div className="sw-chatbox">
            <fieldset className="sw-brief-inline" disabled={busy}>
          <div className="sw-brief-fields"><label className="sw-field sw-name">Dish name<Input unstyled value={name} onChange={(event) => setName(event.target.value)} maxLength={160} placeholder="e.g. Double-stack chicken sandwich" /></label>
          {mealType === 'fast-hack' && <label className="sw-field">Restaurant preset<Select unstyled value={preset} onChange={(event) => setPreset(event.target.value)}>
            <option value="">Choose a restaurant preset</option>
            {presets.map((it) => <option key={it.name}>{it.name}</option>)}
          </Select></label>}
          <label className="sw-field">Visible ingredients<Input unstyled value={visibleIngredients} maxLength={500} onChange={(event) => setVisibleIngredients(event.target.value)} placeholder="e.g. Sweet potato, chickpeas" list="sw-ingredient-suggestions" /></label>
          </div>
          <datalist id="sw-ingredient-suggestions">
            {[...new Set(dish.kind === 'recipe' ? dish.payload.ingredients : dish.payload.nutritionEstimate?.ingredients ?? [])]
              .map(ingredient => <option key={ingredient} value={ingredient} />)}
          </datalist>
            </fieldset>
            <label className="sw-chatbox-label" htmlFor="sw-shoot-message"><StudioIcon kind="spark" size={15} /> Describe your photo</label>
            <Textarea unstyled id="sw-shoot-message" rows={2} maxLength={240} disabled={busy} placeholder="e.g. Show the sweet potato in rustic chunks" value={shootNote} onChange={event => setShootNote(event.target.value)} onKeyDown={composerShortcut} />
            <div className="sw-chatbar">
              <Button variant="plain" className="sw-mobile-tools" type="button" aria-controls="sw-photo-tools" aria-expanded={mobileTools} onClick={() => setMobileTools(!mobileTools)}><StudioIcon kind="sliders" size={16} /> Tools</Button>
              <span className="sw-chat-meta">{shootNote.length >= 210 ? `${shootNote.length}/240` : !name.trim() ? 'Enter a dish name first.' : mealType === 'fast-hack' && !activePreset ? 'Choose a restaurant preset first.' : provider.billable ? 'May use credits' : ''}</span>
              {pending && <Button variant="plain" type="button" onClick={() => activeRun.current?.abort()}>Cancel generation</Button>}
              <Button variant="plain" className="sw-primary sw-chat-submit" type="submit" loading={pending} disabled={!canGenerate}>
                <StudioIcon kind="spark" size={16} /> {pending ? 'Generating…' : 'Generate 4 options'}
              </Button>
            </div>
          </div>
          {error && errorPlace === 'brief' && <Notice tone="error" className="sw-error">{error}</Notice>}
        </form>}
      </section>

      <aside className="sw-panel sw-controls" aria-label="Photo tools" id="sw-photo-tools" hidden={step === 'review'}>
        <div className="sw-composer-heading"><h2><StudioIcon kind="sliders" size={16} /> Photo tools</h2></div>
        <fieldset disabled={busy} className="sw-inputs">
          <div className="sw-tool-rule"><HugeiconsIcon icon={AppIcons.locked} size={15} aria-hidden /><span><strong>{cameraText(compiled.camera)}</strong><small>White background</small></span></div>
          <section className="sw-advanced" aria-label="Photo settings">
          <div className="sw-output-controls">
            <label className="sw-field">Aspect ratio<Select unstyled value={ratio} onChange={(event) => setRatio(event.target.value as StudioOutput['ratio'])}><option value="1:1">1:1 Square</option><option value="4:5">4:5 Portrait</option></Select></label>
            <label className="sw-field">Resolution<Select unstyled value={size} onChange={(event) => setSize(event.target.value as StudioOutput['size'])}><option value="1K">1K Draft</option><option value="2K">2K Production</option><option value="4K">4K Ultra</option></Select></label>
          </div>
          <details className="sw-details"><summary><StudioIcon kind="sliders" size={15} />More settings</summary>
          <div className="sw-group"><h3>Meal type</h3><div className="sw-segments" aria-label="Meal type">
            <Button variant="plain" type="button" aria-pressed={mealType === 'fast-hack'} onClick={() => setMealType('fast-hack')}>Fast Hack</Button>
            <Button variant="plain" type="button" aria-pressed={mealType === 'recipe'} onClick={() => { setMealType('recipe'); setSauces('') }}>Homemade Recipe</Button>
          </div></div>
          <div className="sw-group"><h3>Form factor</h3><div className="sw-forms" aria-label="Form factor">
            {([['bowl', 'Bowl / Flat', '90° overhead'], ['tall', 'Tall / Layered', '0° eye level'], ['pizza', 'Pizza', cameraText(pizzaAngle)]] as const).map(([value, label, angle]) =>
              <Button variant="plain" key={value} type="button" aria-pressed={form === value} onClick={() => setForm(value)}><FormIcon form={value} /><span>{label}</span><small>{angle}</small></Button>)}
          </div>
          {form === 'pizza' && <div className="sw-segments sw-pizza" aria-label="Pizza camera angle">
            <Button variant="plain" type="button" aria-pressed={pizzaAngle === 'overhead'} onClick={() => setPizzaAngle('overhead')}>Overhead</Button>
            <Button variant="plain" type="button" aria-pressed={pizzaAngle === 'side'} onClick={() => setPizzaAngle('side')}>Side view</Button>
          </div>}
          {mealType === 'recipe' && <p className="sw-rule-note">Plain white ceramic · at most two minimal garnishes</p>}</div>
          {mealType === 'fast-hack' && <div className="sw-group">
            <h3>Restaurant preset</h3>
            {activePreset && <details className="sw-details"><summary>Packaging rules and references</summary><dl>
              <dt>Packaging</dt><dd>{activePreset.packaging}</dd><dt>Structure</dt><dd>{activePreset.structure}</dd><dt>Exclude</dt><dd>{activePreset.exclusions.join('; ')}</dd>
            </dl>{activePreset.references?.length ? <div className="sw-references">{activePreset.references.map((src, index) => <AppImage key={src} src={src} alt={`Preset reference ${index + 1}`} />)}</div> : <p>No reference photos assigned.</p>}</details>}
          </div>}
          <div className="sw-group">
            <h3>Dish details</h3>
            <label className="sw-field">Exclude elements <span className="sw-optional">Optional</span><Input unstyled value={exclusions} onChange={(event) => setExclusions(event.target.value)} maxLength={200} placeholder="e.g. Pepper, plastic forks" /></label>
            <label className="sw-field">Exact item count<Input unstyled value={count} onChange={(event) => setCount(event.target.value)} maxLength={100} placeholder="e.g. 3 crunchy tacos" /></label>
            <span className="sw-input-label">Modifications</span>
            <div className="sw-chips" aria-label="Modifications">
              {[...new Set([...MODIFICATIONS, ...modifications])].map((mod) => <Button variant="plain" key={mod} type="button" aria-pressed={modifications.includes(mod)} onClick={() => modifications.includes(mod) ? setModifications(modifications.filter((entry) => entry !== mod)) : addModification(mod)}>{mod}</Button>)}
            </div>
            <div className="sw-inline"><Input unstyled aria-label="Custom modification" value={customModification} onChange={(event) => setCustomModification(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addModification(customModification) }} maxLength={80} placeholder="Add a modification" /><Button variant="plain" type="button" disabled={!customModification.trim()} onClick={() => addModification(customModification)}>Add</Button></div>
            {mealType === 'fast-hack' && <label className="sw-field">Hack sauces <span className="sw-optional">Optional</span><Input unstyled value={sauces} onChange={(event) => setSauces(event.target.value)} maxLength={160} placeholder="e.g. Dipping sauce in a plain cup" /><small>Include only sauces that are structural components of the hack.</small></label>}
          </div>
          <details className="sw-details sw-prompt"><summary>Inspect compiled prompt</summary><h3>Positive prompt</h3><pre>{compiled.positive}</pre><h3>Negative prompt</h3><pre>{compiled.negative}</pre>{candidate?.job && <><h3>Selected version · sent prompt</h3><pre>{candidate.job.prompt}</pre></>}</details>
          </details>
          </section>
        </fieldset>
      </aside>

      <aside className="sw-panel sw-review-rail" aria-label="Review photo" hidden={step !== 'review'}>
        <section className="sw-section" id="sw-step-review" tabIndex={-1} aria-label="Visual QA" hidden={step !== 'review'}>
          <div className="sw-section-title"><div><h3>Final photo checks</h3><p className="sw-note">{activeImageWasMock ? 'Demo photos can be kept for reference, not attached to a dish.' : candidate?.asset?.whiteEdgeVerified === false ? 'Fix the background or choose another photo before saving.' : dish.status === 'published' ? 'Replacing this photo updates a published item. You’ll confirm before it changes.' : 'Saving attaches this photo to the dish. It does not publish the dish.'}</p></div>{!activeImageWasMock && <small>{checked.length} / {CHECKS.length} confirmed</small>}</div>
          {!activeImageWasMock && <><progress max={CHECKS.length} value={checked.length} aria-label="Photo checks complete" />
          <fieldset disabled={!candidate || !ready || busy || activeImageWasMock} className="sw-checklist">
            {CHECKS.map(([id, label, hint]) => <label key={id} className="sw-check">
              <Input unstyled type="checkbox" checked={checked.includes(id)} onChange={(event) => setChecked(event.target.checked ? [...checked, id] : checked.filter((entry) => entry !== id))} />
              <span><strong>{label}</strong><small>{id === 'vessel' && mealType === 'recipe' ? 'Plain white ceramic dinnerware' : hint}</small></span>
            </label>)}
          </fieldset>
          <p className="sw-note sw-check-help">{!candidate ? 'Generate or select an image before reviewing.' : activeImageWasMock ? 'QA approval is unavailable for preview images.' : 'Confirm all five checks and add alt text to approve this image.'}</p></>}
        </section>

        <footer className="sw-bottom" hidden={step !== 'review'}>
          {error && errorPlace === 'review' && <Notice tone="error" className="sw-error">{error}</Notice>}

          <label className="sw-field">Image alt text<Input unstyled value={alt} disabled={!candidate || busy} onChange={(event) => setAlt(event.target.value)} maxLength={250} /></label>
          {feedback && <LiveMessage as="p" className="sw-feedback">{feedback}</LiveMessage>}
          {fromCreator && selectedIsApproved && <Link to={`/create/${KIND_ROUTE[dish.kind]}/${encodeURIComponent(dish.id)}?step=preview`}>Preview the dish with this photo</Link>}
          <div className="sw-actions">
            <Button variant="plain" type="button" disabled={busy} onClick={() => moveTo('refine')}>Back to refine</Button>
            <Button variant="plain" type="button" className="sw-ghost" ref={flagButton} disabled={!candidate || busy} onClick={() => setFlagOpen(true)}>Flag recurring issue</Button>
            <Button variant="plain" type="button" className="sw-primary" loading={saving} disabled={!canSave} onClick={() => void approve()}>{saving ? 'Saving…' : activeImageWasMock ? 'Save preview image' : 'Approve & save'}</Button>
          </div>
        </footer>
      </aside>
    </div>
    <Dialog open={step === 'refine'} onDismiss={() => { if (!busy) moveTo('pick') }} className="sw-dialog sw-refine-dialog" aria-labelledby="sw-refine-title">
      <header className="sw-refine-header"><div><h2 id="sw-refine-title">Refine photo</h2><p>{name || title}</p></div><Button variant="plain" type="button" disabled={busy} className="sw-modal-close" aria-label="Close" onClick={() => moveTo('pick')}><StudioIcon kind="close" size={20} /></Button></header>
      <div className="sw-refine-body"><div className="sw-refine-photo">{step === 'refine' && renderPreview()}</div>
        <section className="sw-section sw-tools sw-dialog-thread" aria-label="Quick fixes" id="sw-step-refine" tabIndex={-1}>
          <div className="sw-section-title"><h3>Ask for a change</h3><p className="sw-note">{candidate?.asset ? `Editing ${candidate.label.toLowerCase()}.` : candidate ? 'This catalogue photo can’t be edited directly. Changes create new options from the brief.' : 'Select a photo to start refining.'}</p></div>
          {!!editRequests.length && <ol ref={chatHistory} className="sw-edit-history" aria-label="Edit requests">
            {editRequests.map(edit => <li key={edit.jobId}><span>{edit.from}</span><strong>{edit.request}</strong>
              <div className="sw-reply"><small><StudioIcon kind="photo" size={14} /> Image Studio · {provider.billable ? 'New edits' : 'Demo edits'}</small>
                <div className="sw-edit-versions">{batches.find(batch => batch.job.id === edit.jobId)?.images.map((image, index) => <Button key={image.ref} variant="plain" type="button" aria-pressed={candidate?.ref === image.ref} aria-label={`Select edit version ${index + 1} for ${edit.request}`} disabled={busy} onClick={() => select(image)}><AppImage src={image.ref} alt="" /></Button>)}</div>
              </div>
            </li>)}
          </ol>}
          <div className="sw-chips">
            {FIXES.filter(([label]) => (label !== 'Strict side view' || compiled.camera === 'side') && (label !== 'Remove plate' || mealType === 'fast-hack')).map(([label]) =>
              <Button variant="plain" key={label} type="button" disabled={!canGenerate || !candidate} aria-pressed={fixNote === label} onClick={() => { setFixNote(label); document.getElementById('sw-edit-message')?.focus() }}>{label}</Button>)}
          </div>
          <form className="sw-composer" onSubmit={(event) => {
            event.preventDefault()
            if (!canGenerate || !candidate || !fixNote.trim()) return
            const suggestion = FIXES.find(([label]) => label === fixNote.trim())
            void generate(suggestion ? [suggestion[1]] : [], suggestion ? '' : fixNote, 'edit')
          }}>
            <div className="sw-chatbox">
              <label className="sw-chatbox-label" htmlFor="sw-edit-message"><StudioIcon kind="photo" size={15} /> Edit this photo</label>
              <Textarea unstyled id="sw-edit-message" rows={2} aria-label="Custom fix instruction" disabled={!candidate || busy} value={fixNote} onChange={(event) => setFixNote(event.target.value)} onKeyDown={composerShortcut} maxLength={240} placeholder="Try: Make the plating less tidy." />
              <div className="sw-chatbar">
                <span className="sw-chat-meta">{fixNote.length >= 210 ? `${fixNote.length}/240` : provider.billable ? 'May use credits' : ''}</span>
                <Button variant="plain" className="sw-primary sw-chat-submit" type="submit" disabled={!canGenerate || !candidate || !fixNote.trim()}><StudioIcon kind="send" size={16} /> Apply edit</Button>
              </div>
            </div>
          </form>
          {pending && errorPlace === 'edit' && <div className="sw-edit-pending"><LiveMessage as="p">Creating new options…</LiveMessage><Button variant="plain" type="button" onClick={() => activeRun.current?.abort()}>Cancel edit</Button></div>}
          {error && errorPlace === 'edit' && <Notice tone="error" className="sw-error">{error}</Notice>}
          <div className="sw-next-bar">
            <Button variant="plain" type="button" disabled={busy} onClick={() => moveTo('pick')}>Back to options</Button>
            <Button variant="plain" type="button" className="sw-primary" disabled={!candidate || busy} onClick={() => moveTo('review')}><StudioIcon kind="check" size={16} />Review selected photo</Button>
          </div>
        </section>

      </div>
    </Dialog>
    {flagOpen && <FlagDialog open preset={(candidate?.job ? candidate.job.slots.preset : activePreset?.name) ?? ''} close={closeFlag} save={flag} />}
  </div>
}
