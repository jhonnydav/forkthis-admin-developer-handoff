import { Notice } from '@/components/ui/Feedback'
import { LiveMessage, Button } from '@/components/ui'
import { Input, Textarea } from "@/components/ui/Field"
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import type { ContentItem } from '@/models/content'
import { type Asset, type AssetId, assetRef } from '@/models/asset'

import { VARIANTS_PER_RUN, type GenerationJob } from '@/models/generation'
import { BRAND_NAMES, slotsForItem, tagsForItem } from '@/lib/generationSlots'
import { providerFor } from '@/lib/imageProvider'
import { imageQueue } from '@/lib/imageQueue'
import { KIND_LABEL, KIND_ROUTE, titleFor } from '@/lib/contentDisplay'
import {
  MAX_REFERENCES,
  adoptVariant,
  discardRunExcept,
  jobById,
  startRun,
  useGenerationJobs,
} from '@/state/generationStore'
import { adoptAsset, useAssets } from '@/state/assetStore'
import { dispatchContent, useContentItems } from '@/state/contentStore'
import { useSettings } from '@/state/settingsStore'
import { AppImage } from '@/components/AppImage'
import { AssetPicker } from '@/components/AssetPicker'
import { UploadDialog } from '@/components/UploadDialog'

import { Icon, Lightbox, ReviewPanel, SimulatedChip } from '@/components/studio/StudioParts'
import {
  cameraLabel,
  promptFor,
  slotsFromJob,
  summaryOf,
  withReferences,
  type Slots,
} from '@/components/studio/studioHelpers'
import { StudioTabs } from '@/screens/studio/StudioTabs'
import { AppIcons } from '@/theme/icons'

const BLANK: Slots = { dish: '', components: '', vessel: 'plate', cuisine: '' }

const slotsOf = (item: ContentItem): Slots => {
  const p = slotsForItem(item)
  return p.template === 'restaurant'
    ? { dish: '', components: '', vessel: 'plate', cuisine: p.cuisine }
    : { dish: p.dish, components: p.components, vessel: p.vessel, cuisine: '' }
}

/**
 * The Studio — a place to make images, not a dialog you are sent into.
 *
 * Laid out the way the image tools editors already use are: a wall of what
 * has been made, a composer docked at the bottom, and an inspector that opens
 * beside the wall rather than over it. The console's own white language, not
 * a dark canvas; the rules are the same as the per-item studio's and none are
 * relaxed:
 *
 * - the house style is not a prompt box — the composer holds only the slots
 *   of `AI-IMAGERY.md`, and "Style" shows the rest, read-only;
 * - the mock never passes for real — the notice stays up and every simulated
 *   tile says so;
 * - runs are session-scoped: what you did not keep is discarded when you
 *   leave, and only what you saved or used survives;
 * - alt text is required, and an image goes onto an item only through the
 *   same by-eye confirmations as everywhere else.
 *
 * With an item chosen, "Use" puts the image on that item. With none, the
 * Studio is a sketchpad: images can be saved to the library, not placed.
 */
export function Studio() {
  const items = useContentItems()
  const assets = useAssets()
  const jobs = useGenerationJobs()
  const settings = useSettings()
  const provider = providerFor()

  const [params] = useSearchParams()
  const [item, setItem] = useState<ContentItem | null>(null)
  const [slots, setSlots] = useState<Slots>(BLANK)
  const [vessel, setVessel] = useState<Slots['vessel']>('plate')
  const [referenceIds, setReferenceIds] = useState<AssetId[]>([])
  const [runIds, setRunIds] = useState<string[]>([])
  const [pending, setPending] = useState<Slots | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<AssetId | null>(null)
  const [enlarged, setEnlarged] = useState(false)
  const [alt, setAlt] = useState('')
  const [picking, setPicking] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [pickingItem, setPickingItem] = useState(false)
  const [done, setDone] = useState<{ title: string; to: string } | null>(null)

  const runIdsRef = useRef<string[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const seedRef = useRef<number | null>(null)
  const promotedRef = useRef<Set<AssetId>>(new Set())

  const template = item ? slotsForItem(item).template : 'recipe'
  const isRestaurant = template === 'restaurant'
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets])
  const runs = runIds
    .map((id) => jobs.find((j) => j.id === id))
    .filter((j): j is GenerationJob => j?.status === 'ready')
  const wall = [...runs].reverse().flatMap((run, r) =>
    run.variantIds.map((id, v) => ({ id, run, runNumber: runs.length - r, number: v + 1 })),
  )
  /** What has already been kept: the library's images, newest first, apart
   * from anything still on the wall above. The Studio is where you find them
   * again as well as where you make them. */
  const onWall = new Set(wall.map((w) => w.id))
  const recent = useMemo(
    () =>
      assets
        .filter((a) => a.state === 'library' && !onWall.has(a.id))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .slice(0, 12),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, wall.length],
  )
  type Chosen = { id: AssetId; run?: GenerationJob; runNumber: number; number: number }
  const chosen: Chosen | undefined =
    wall.find((w) => w.id === selected) ??
    (() => {
      const i = recent.findIndex((a) => a.id === selected)
      return i >= 0 ? { id: recent[i].id, runNumber: 0, number: i + 1 } : undefined
    })()
  const stepList: AssetId[] = [...wall.map((w) => w.id), ...recent.map((a) => a.id)]
  const blank = isRestaurant ? slots.cuisine.trim() === '' : slots.dish.trim() === ''
  /** Items that need an image first; failing that, a few recipes to start from. */
  const suggestions = useMemo(() => {
    const needing = imageQueue(items, assets).filter((r) => r.required).slice(0, 4).map((r) => r.item)
    return needing.length > 0 ? needing : items.filter((i) => i.kind === 'recipe').slice(0, 4)
  }, [items, assets])
  const suggestionsNeedImages = imageQueue(items, assets).some((r) => r.required)

  // Anything still `ready` when the Studio closes is discarded, except what
  // was saved or kept as a reference — the same session rule as the dialog.
  useEffect(
    () => () => {
      abortRef.current?.abort()
      const keep = [...promotedRef.current]
      for (const id of runIdsRef.current) {
        if (jobById(id)?.status === 'ready') void discardRunExcept(id, keep)
      }
    },
    [],
  )

  const nextSeed = (): number => {
    seedRef.current ??= Math.floor(Math.random() * 1_000_000)
    const seed = seedRef.current
    seedRef.current = seed + 100
    return seed
  }

  const choose = (next: ContentItem | null) => {
    setItem(next)
    setPickingItem(false)
    setDone(null)
    if (next) {
      const s = slotsOf(next)
      setSlots(s)
      setVessel(s.vessel)
      setAlt(titleFor(next))
    } else {
      setSlots(BLANK)
      setVessel('plate')
    }
  }

  const generate = async (from: Slots = { ...slots, vessel }, refs: AssetId[] = referenceIds) => {
    if (pending) return
    setError(null)
    setDone(null)
    const controller = new AbortController()
    abortRef.current = controller
    setPending(from)
    try {
      const id = await startRun(
        {
          ...(item ? { itemId: item.id } : {}),
          kind: item?.kind ?? 'recipe',
          template,
          slots: isRestaurant
            ? { cuisine: from.cuisine }
            : { dish: from.dish, components: from.components, vessel: from.vessel },
          prompt: promptFor(template, from, refs.length),
          brandNames: BRAND_NAMES,
          tags: item ? tagsForItem(item) : [],
          createdBy: item?.author ?? 'admin.user',
          seed: nextSeed(),
          ...(refs.length > 0 ? { referenceIds: refs } : {}),
        },
        controller.signal,
      )
      runIdsRef.current = [...runIdsRef.current, id]
      setRunIds(runIdsRef.current)
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError'
      if (!aborted) setError(e instanceof Error ? e.message : 'Generation failed.')
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setPending(null)
    }
  }

  const addReference = (id: AssetId) =>
    setReferenceIds((r) => (r.includes(id) || r.length >= MAX_REFERENCES ? r : [...r, id]))

  /** Saved or referenced images must outlive their run, so they are promoted
   * to the library now and remembered for the cleanup above. */
  const keep = (id: AssetId, text: string) => {
    if (assetById.get(id)?.state !== 'library') adoptAsset(id, text.trim() || 'Generated image')
    promotedRef.current.add(id)
  }

  const placeOnItem = async () => {
    if (!chosen || !item || alt.trim().length === 0) return
    adoptAsset(chosen.id, alt.trim())
    if (chosen.run) await adoptVariant(chosen.run.id, chosen.id, [...promotedRef.current])
    dispatchContent({
      type: 'save',
      item: {
        ...item,
        updatedAt: new Date().toISOString(),
        payload: { ...item.payload, image: assetRef(chosen.id) },
      } as ContentItem,
    })
    setDone({ title: titleFor(item), to: `/content/${KIND_ROUTE[item.kind]}/${item.id}` })
    setSelected(null)
  }

  const saveToLibrary = () => {
    if (!chosen || alt.trim().length === 0) return
    keep(chosen.id, alt)
    setSelected(null)
    setDone({ title: 'the library', to: '/media' })
  }

  const stepSelected = (delta: number) => {
    if (!chosen) return
    const i = stepList.indexOf(chosen.id)
    const next = stepList[(i + delta + stepList.length) % stepList.length]
    if (next) setSelected(next)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (uploading || picking) return
        if (enlarged) setEnlarged(false)
        else if (selected) setSelected(null)
        else if (pickingItem) setPickingItem(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** `?item=` opens the Studio already pointed at one record — how the editor
   * and the catalogue send you here. Applied once, on arrival. */
  const arrived = useRef(false)
  useEffect(() => {
    if (arrived.current) return
    arrived.current = true
    const id = params.get('item')
    const found = id ? items.find((i) => i.id === id) : undefined
    if (found) choose(found)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const set = <K extends keyof Slots>(key: K, value: Slots[K]) => setSlots((s) => ({ ...s, [key]: value }))

  return (
    <div className={clsx('relative flex min-h-[calc(100dvh-7.5rem)] flex-col', chosen && 'xl:pr-[420px]')}>
      <header className="mb-5">
        <h1 className="text-[32px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">
          Studio
        </h1>
        <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">
          Make, review and organise images for your catalogue.
        </p>
      </header>

      <StudioTabs />

      <ol aria-label="Image creation steps" className="mb-5 grid grid-cols-3 gap-2">
        {[
          { title: '1. Choose and describe', detail: item ? `For ${titleFor(item).trim() || 'Untitled draft'}` : 'Choose an item or describe a dish', active: !pending && wall.length === 0 && !chosen },
          { title: '2. Generate options', detail: pending ? 'Generating images' : `${VARIANTS_PER_RUN} options per run`, active: pending !== null },
          { title: '3. Select and save', detail: chosen ? 'Review the selected image' : 'Select an image to review it', active: pending === null && (!!chosen || wall.length > 0) },
        ].map((step) => (
          <li key={step.title} aria-current={step.active ? 'step' : undefined} className={clsx('rounded-2xl px-2 py-3 text-[11px] sm:px-4 sm:text-[12px]', step.active ? 'bg-primary-soft text-brand-navy' : 'bg-surface-card text-text-secondary')}>
            <p className="font-semibold text-text-primary">{step.title}</p>
            <p className="mt-0.5 hidden sm:block">{step.detail}</p>
          </li>
        ))}
      </ol>

      {/* Which provider is live. Never omitted. */}
      <div
        className={clsx(
          'mb-4 rounded-xl border px-4 py-2 text-[12px] leading-snug',
          provider.billable
            ? 'border-status-review-text/30 bg-status-review-fill text-status-review-text'
            : 'border-border-divider bg-surface-card text-text-secondary',
        )}
      >
        {provider.billable ? (
          <>
            <span className="font-semibold">Live provider · {settings.imageModel}.</span> Each run
            generates four images and costs real money.
          </>
        ) : (
          <>
            <span className="font-semibold text-text-primary">Image generation is unavailable.</span> Previews
            are flat, watermarked placeholders and can’t be published.
          </>
        )}
      </div>

      {done && (
        <LiveMessage as="div"
          role="status"
          className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary"
        >
          <span className="min-w-0 flex-1">
            Saved to <span className="font-semibold">{done.title}</span>.
          </span>
          <Link
            to={done.to}
            className="rounded-md text-[12px] font-semibold underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus"
          >
            Open
          </Link>
          <Button variant="ghost" size="sm" onClick={() => setDone(null)}>
            Dismiss
          </Button>
        </LiveMessage>
      )}

      {/* ── The composer         ─────────────────────────────── */}
      <div className="mb-6">
        <div
          className={clsx(
            'rounded-2xl bg-surface-card p-5 shadow-raised sm:p-6',
          )}
        >
          {error && (
            <Notice tone="error"   className="mb-2 rounded-lg border border-border-strong px-3 py-2 text-[12px] text-error-red">
              {error}
            </Notice>
          )}

          <div className="mb-4 flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-icon-well text-icon-well-ink"><Icon name="generate" size={20} /></span>
            <div><h2 className="text-[17px] font-medium text-brand-navy">Create an image</h2><p className="mt-0.5 text-[12px] text-text-secondary">Describe the food and choose where it belongs.</p></div>
          </div>

          {isRestaurant ? (
            <label className="block text-[12px] font-semibold text-text-secondary">Cuisine
            <Input unstyled
              aria-label="Cuisine"
              placeholder="The kind of place — e.g. Sandwiches (never a chain’s name)"
              value={slots.cuisine}
              onChange={(e) => set('cuisine', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !blank && void generate()}
              className="w-full bg-transparent px-1 py-1 text-[16px] font-semibold text-text-primary outline-none placeholder:font-light placeholder:text-text-tertiary"
            />
            </label>
          ) : (
            <>
              <label className="block text-[12px] font-semibold text-text-secondary">Dish
              <Input unstyled
                aria-label="Dish"
                placeholder="Describe the dish — e.g. Lemon herb salmon"
                value={slots.dish}
                onChange={(e) => set('dish', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !blank && void generate()}
                className="w-full bg-transparent px-1 py-1 text-[16px] font-semibold text-text-primary outline-none placeholder:font-light placeholder:text-text-tertiary"
              />
              </label>
              <label className="mt-2 block text-[12px] font-semibold text-text-secondary">Main components <span className="font-normal">(optional)</span>
              <Input unstyled
                aria-label="Main components"
                placeholder="What is on the plate, with honest quantities"
                value={slots.components}
                onChange={(e) => set('components', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !blank && void generate()}
                className="w-full bg-transparent px-1 py-1 text-[13px] text-text-primary outline-none placeholder:text-text-tertiary"
              />
              </label>
            </>
          )}

          {referenceIds.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
              {referenceIds.map((id) => (
                <div key={id} className="relative">
                  {assetById.has(id) ? (
                    <AppImage
                      src={assetRef(id)}
                      alt={assetById.get(id)?.alt || 'Reference image'}
                      className="aspect-[4/3] w-14 rounded-md border border-border-default object-cover"
                    />
                  ) : (
                    <span className="flex aspect-[4/3] w-14 items-center justify-center rounded-md border border-dashed border-border-default px-1 text-center text-[9px] text-text-secondary">
                      Deleted
                    </span>
                  )}
                  <Button variant="plain"
                    type="button"
                    aria-label="Remove reference"
                    onClick={() => setReferenceIds((r) => r.filter((x) => x !== id))}
                    className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-border-strong bg-surface-card text-text-primary"
                  >
                    <HugeiconsIcon icon={AppIcons.close} size={10} strokeWidth={2} />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-divider pt-3">
            <div className="relative">
              <Button variant="plain"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={pickingItem}
                onClick={() => setPickingItem((o) => !o)}
                className="flex h-8 max-w-[14rem] items-center gap-1.5 rounded-full border border-border-strong bg-surface-card px-3 text-[12px] font-semibold text-text-primary outline-none transition-colors hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="text-text-secondary">For</span>
                <span className="truncate">{item ? titleFor(item) : 'No item'}</span>
                <span aria-hidden className="text-text-secondary">▾</span>
              </Button>
              {pickingItem && (
                <ItemPicker items={items} current={item} onPick={choose} onClose={() => setPickingItem(false)} />
              )}
            </div>

            {!isRestaurant && (
              <div role="radiogroup" aria-label="Vessel" className="inline-flex rounded-full border border-border-default bg-background-warm p-0.5">
                {(['plate', 'bowl'] as const).map((v) => (
                  <Button variant="plain"
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={vessel === v}
                    onClick={() => setVessel(v)}
                    className={clsx(
                      'h-7 rounded-full px-3 text-[12px] font-semibold capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus',
                      vessel === v ? 'bg-surface-card text-text-primary shadow-sm' : 'text-text-secondary',
                    )}
                  >
                    {v}
                  </Button>
                ))}
              </div>
            )}
            <span className="hidden text-[11px] text-text-secondary sm:inline">
              {cameraLabel(template, vessel)} · 4:3 · {VARIANTS_PER_RUN} images
            </span>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {referenceIds.length < MAX_REFERENCES ? (
                <Button variant="ghost" size="sm" icon="media" onClick={() => setPicking(true)}>
                  Reference{referenceIds.length > 0 ? ` ${referenceIds.length}/${MAX_REFERENCES}` : ''}
                </Button>
              ) : (
                <span className="text-[11px] text-text-secondary">
                  {MAX_REFERENCES} of {MAX_REFERENCES} references
                </span>
              )}
              <Button variant="ghost" size="sm" icon="import" onClick={() => setUploading(true)}>
                Upload
              </Button>
              {pending ? (
                <Button variant="secondary" onClick={() => abortRef.current?.abort()}>
                  Cancel
                </Button>
              ) : null}
              <Button variant="primary" icon="generate" loading={pending !== null} disabled={pending !== null || blank} onClick={() => void generate()}>
                {pending ? 'Generating…' : 'Generate'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ── The wall ─────────────────────────────────────────── */}
      <section aria-label="Generated images" className="flex-1 pb-6">
        {wall.length === 0 && !pending ? (
          <div className={clsx('flex flex-col items-center text-center', recent.length > 0 ? 'pb-6 pt-2' : 'py-12 sm:py-20')}>
            <span className={clsx('mb-4 size-14 items-center justify-center rounded-3xl bg-icon-well text-icon-well-ink', recent.length > 0 ? 'hidden' : 'flex')}>
              <Icon name="generate" size={26} />
            </span>
            <h2 className={clsx('font-bold tracking-[-0.03em] text-text-primary', recent.length > 0 ? 'text-[20px] leading-7' : 'text-[26px] leading-8')}>
              What do you want to picture?
            </h2>
            <p className={clsx('mt-2 max-w-md text-[13px] leading-relaxed text-text-secondary', recent.length > 0 && 'hidden')}>
              Pick an item below to start from its record, or type a dish. Everything you make
              stays here until you save it or leave.
            </p>
            {suggestions.length > 0 && (
              <div className={clsx('flex max-w-xl flex-wrap justify-center gap-2', recent.length > 0 ? 'mt-3' : 'mt-6')}>
                {suggestions.map((s) => (
                  <Button variant="plain"
                    key={s.id}
                    type="button"
                    onClick={() => choose(s)}
                    className="rounded-full border border-border-default bg-surface-card px-3.5 py-1.5 text-[12px] font-semibold text-text-primary outline-none transition-[background-color,transform] hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus active:scale-95"
                  >
                    {titleFor(s).trim() || 'Untitled draft'}
                    {suggestionsNeedImages && (
                      <span className="ml-1.5 font-normal text-text-secondary">needs an image</span>
                    )}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
            {pending &&
              Array.from({ length: VARIANTS_PER_RUN }, (_, i) => (
                <div
                  key={`p${i}`}
                  aria-busy="true"
                  className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-background-warm"
                >
                  <span
                    aria-hidden
                    className="absolute inset-0 animate-pulse bg-surface-card"
                    style={{ animationDelay: `${i * 150}ms` }}
                  />
                  {i === 0 && (
                    <span className="absolute bottom-3 left-3 text-[11px] font-semibold text-text-secondary">
                      Generating {summaryOf(template, pending)}…
                    </span>
                  )}
                </div>
              ))}
            {wall.map((w, i) => {
              const asset = assetById.get(w.id)
              const kept = asset?.state === 'library'
              return (
                <div
                  key={w.id}
                  style={{ animationDelay: `${(i % VARIANTS_PER_RUN) * 80}ms` }}
                  className={clsx(
                    'group relative aspect-[4/3] animate-reveal overflow-hidden rounded-2xl bg-background-warm motion-reduce:animate-none',
                    selected === w.id && 'ring-2 ring-indicator ring-offset-2',
                  )}
                >
                  <Button variant="plain"
                    type="button"
                    aria-pressed={selected === w.id}
                    aria-label={`Run ${w.runNumber}, image ${w.number}${kept ? ', saved' : ''}`}
                    onClick={() => {
                      setSelected(w.id)
                      if (item) setAlt((a) => a || titleFor(item))
                    }}
                    className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <AppImage
                      src={assetRef(w.id)}
                      alt=""
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                    />
                  </Button>
                  {!provider.billable && <SimulatedChip />}
                  {kept && (
                    <span className="pointer-events-none absolute right-2 top-2 rounded-md bg-surface-card/90 px-1.5 py-0.5 text-[11px] font-bold text-text-primary">
                      Saved
                    </span>
                  )}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-text-primary/55 to-transparent p-2.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                    <span className="truncate text-[11px] font-semibold text-text-on-dark">
                      {withReferences(summaryOf(template, slotsFromJob(w.run)), w.run.referenceIds)}
                    </span>
                    <span className="shrink-0 text-[11px] font-bold text-text-on-dark">#{w.number}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section aria-label="From the library" className="pb-6">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-bold text-text-primary">From the library</h2>
            <Link
              to="/media"
              className="rounded-md text-[12px] font-semibold text-text-secondary underline-offset-2 hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-focus"
            >
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {recent.map((a, i) => (
              <li key={a.id} style={{ animationDelay: `${i * 40}ms` }} className="animate-reveal motion-reduce:animate-none">
                <Button variant="plain"
                  type="button"
                  aria-pressed={selected === a.id}
                  aria-label={`Library image: ${a.alt}`}
                  onClick={() => {
                    setSelected(a.id)
                    if (item) setAlt(a.alt || titleFor(item))
                    else setAlt(a.alt)
                  }}
                  className={clsx(
                    'group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-background-warm outline-none focus-visible:ring-2 focus-visible:ring-focus',
                    selected === a.id && 'ring-2 ring-indicator ring-offset-2',
                  )}
                >
                  <AppImage
                    src={assetRef(a.id)}
                    alt=""
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none"
                  />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── The inspector, beside the wall ───────────────────── */}
      {chosen && (
        <aside
          aria-label={chosen.run ? `Image ${chosen.number}` : 'Library image'}
          className="fixed inset-x-2 bottom-2 top-20 z-30 flex animate-fade-up flex-col overflow-y-auto rounded-2xl border border-border-default bg-surface-card shadow-raised xl:inset-x-auto xl:right-2.5 xl:top-2.5 xl:bottom-2.5 xl:w-[400px]"
        >
          <div className="flex items-center gap-2 border-b border-border-divider px-4 py-3">
            <h2 className="text-[14px] font-bold text-text-primary">
              {chosen.run ? `Run ${chosen.runNumber} · Image ${chosen.number}` : 'From the library'}
            </h2>
            <Button variant="plain"
              type="button"
              aria-label="Close"
              onClick={() => setSelected(null)}
              className="ml-auto rounded-full p-1.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
            >
              <HugeiconsIcon icon={AppIcons.close} size={16} strokeWidth={1.8} />
            </Button>
          </div>
          <div className="space-y-4 p-4">
            <div className="relative overflow-hidden rounded-xl bg-background-warm">
              <AppImage src={assetRef(chosen.id)} alt="" className="aspect-[4/3] w-full object-cover" />
              {!provider.billable && <SimulatedChip />}
            </div>

            {item ? (
              <ReviewPanel
                key={chosen.id}
                item={item}
                asset={assetById.get(chosen.id)}
                id={chosen.id}
                number={chosen.number}
                label={chosen.run ? undefined : 'this image'}
                alt={alt}
                onAlt={setAlt}
                onAdopt={placeOnItem}
                onEnlarge={() => setEnlarged(true)}
                onUseAsReference={() => {
                  keep(chosen.id, alt)
                  addReference(chosen.id)
                }}
                isReference={referenceIds.includes(chosen.id)}
                referenceFull={referenceIds.length >= MAX_REFERENCES}
              />
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="studio-free-alt" className="mb-1 block text-[12px] font-semibold text-text-primary">
                    Alt text <span className="font-light text-text-secondary">· required to save</span>
                  </label>
                  <Textarea unstyled
                    id="studio-free-alt"
                    rows={2}
                    value={alt}
                    onChange={(e) => setAlt(e.target.value)}
                    className="w-full resize-none rounded-lg border border-border-strong bg-surface-card px-2.5 py-2 text-[13px] outline-none focus:border-focus focus:ring-2 focus:ring-focus/15"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={saveToLibrary} disabled={alt.trim().length === 0}>
                    Save to library
                  </Button>
                  <Button
                    variant="secondary"
                    icon="media"
                    disabled={referenceIds.includes(chosen.id) || referenceIds.length >= MAX_REFERENCES}
                    onClick={() => {
                      keep(chosen.id, alt || 'Generated image')
                      addReference(chosen.id)
                    }}
                  >
                    Use as reference
                  </Button>
                </div>
                <p className="text-[11px] leading-relaxed text-text-secondary">
                  To put an image on a recipe or fast hack, choose it under <span className="font-semibold">For</span> first —
                  it then has to pass the same checks as anywhere else.
                </p>
              </div>
            )}

            <details className="rounded-xl border border-border-divider bg-surface-white p-3">
              <summary className="cursor-pointer text-[12px] font-semibold text-text-secondary">{chosen.run ? 'Prompt for this run' : 'Where it came from'}</summary>
              <pre className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-text-secondary">
                {chosen.run?.prompt ?? (assetById.get(chosen.id)?.imageSource.kind === 'generated' ? (assetById.get(chosen.id)!.imageSource as { prompt: string }).prompt : 'Not generated here.')}
              </pre>
            </details>
          </div>
        </aside>
      )}

      {enlarged && chosen && (
        <Lightbox
          id={chosen.id}
          number={chosen.number}
          total={stepList.length}
          simulated={!provider.billable}
          onStep={stepSelected}
          onClose={() => setEnlarged(false)}
        />
      )}

      {picking && (
        <AssetPicker
          kind={item?.kind ?? 'recipe'}
          mode="reference"
          onPickAsset={(a: Asset) => addReference(a.id)}
          onClose={() => setPicking(false)}
        />
      )}

      {uploading && (
        <UploadDialog
          title="Upload a photo"
          tags={item ? tagsForItem(item) : []}
          onSaved={(a) => {
            promotedRef.current.add(a.id)
            addReference(a.id)
            setUploading(false)
          }}
          onClose={() => setUploading(false)}
        />
      )}
    </div>
  )
}

/** A searchable list of every item, so the Studio can start from any record. */
function ItemPicker({
  items,
  current,
  onPick,
  onClose,
}: {
  items: ContentItem[]
  current: ContentItem | null
  onPick: (item: ContentItem | null) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [onClose])
  const shown = items
    .filter((i) => titleFor(i).toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 8)
  return (
    <div
      ref={ref}
      className="absolute left-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-3rem)] animate-pop overflow-hidden rounded-2xl border border-border-default bg-surface-card shadow-raised"
    >
      <Input unstyled
        autoFocus
        aria-label="Search items"
        placeholder="Search recipes, fast hacks, restaurants"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full border-b border-border-divider bg-transparent px-3 py-2.5 text-[13px] outline-none placeholder:text-text-tertiary"
      />
      <ul role="listbox" aria-label="Items" className="max-h-64 overflow-y-auto p-1">
        <li role="option" aria-selected={current === null}>
          <Button variant="plain"
            type="button"
            onClick={() => onPick(null)}
            className="w-full rounded-lg px-2.5 py-2 text-left text-[13px] text-text-secondary hover:bg-background-warm"
          >
            No item — just explore
          </Button>
        </li>
        {shown.map((i) => (
          <li key={i.id} role="option" aria-selected={current?.id === i.id}>
            <Button variant="plain"
              type="button"
              onClick={() => onPick(i)}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] hover:bg-background-warm"
            >
              <span className="min-w-0 truncate font-medium text-text-primary">{titleFor(i)}</span>
              <span className="shrink-0 text-[11px] text-text-secondary">{KIND_LABEL[i.kind]}</span>
            </Button>
          </li>
        ))}
        {shown.length === 0 && <li className="px-2.5 py-2 text-[12px] text-text-secondary">Nothing matches.</li>}
      </ul>
    </div>
  )
}
