import { Notice } from '@/components/ui/Feedback'
import { ModalSurface, Button } from '@/components/ui'
import { useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import type { ContentItem } from '@/models/content'
import { type Asset, type AssetId, assetRef } from '@/models/asset'

import { VARIANTS_PER_RUN, type GenerationJob } from '@/models/generation'
import { BRAND_NAMES, slotsForItem, tagsForItem } from '@/lib/generationSlots'
import { providerFor } from '@/lib/imageProvider'
import {
  MAX_REFERENCES,
  adoptVariant,
  discardRunExcept,
  jobById,
  startRun,
  useGenerationJobs,
} from '@/state/generationStore'
import { adoptAsset, useAssets } from '@/state/assetStore'
import { useSettings } from '@/state/settingsStore'
import { AssetPicker } from '@/components/AssetPicker'
import { UploadDialog } from '@/components/UploadDialog'

import { KIND_LABEL, titleFor } from '@/lib/contentDisplay'
import {
  BriefPanel,
  EmptyOptions,
  Lightbox,
  OptionTile,
  ReviewPanel,
  Stepper,
} from '@/components/studio/StudioParts'
import {
  promptFor,
  slotsFromJob,
  stepOf,
  summaryOf,
  withReferences,
  type Slots,
} from '@/components/studio/studioHelpers'

/**
 * A-05's image studio, reworked 2026-10-30 around four steps — **describe,
 * generate, compare, approve** — shown in a stepper and laid out left to
 * right: the brief on the left, the options and their checks on the right.
 *
 * What changed, and why:
 *
 * - **It used to bury the choice.** Options opened one at a time in a modal,
 *   so comparing two meant opening, closing and remembering. Options are now
 *   toggles in a grid that stays on screen, with the check panel beneath.
 * - **The checks were a list to read.** They are now the three-or-four a
 *   person must make by eye, as a gate on "Use" — plus a crop strip that shows
 *   the 4:3 / 1:1 / 16:9 crops instead of describing them.
 * - **The prompt was a sentence with highlighted words.** It is labelled
 *   fields now (see `BriefPanel`).
 *
 * What did not change — every guarantee the earlier studio made still holds:
 *
 * 1. **The house style is not a prompt box.** Only the three slots of
 *    `AI-IMAGERY.md` are inputs; the full composed prompt is shown read-only.
 * 2. **The mock never passes for real.** The strip under the header names the
 *    live provider, and every simulated tile carries its own legible
 *    "Simulated" chip.
 * 3. **Runs are session-scoped.** A new run does not discard the last; every
 *    run still `ready` when the studio unmounts is discarded, so exactly one
 *    option survives an adoption and none survive a close — except options
 *    kept as references, which need their bytes.
 * 4. **Alt text is required**, beside the one action that needs it.
 * 5. **References match subject and arrangement only**, at most
 *    `MAX_REFERENCES` per run.
 */
export function GenerationStudio({
  item,
  onAdopt,
  onClose,
}: {
  item: ContentItem
  onAdopt: (ref: string) => void
  onClose: () => void
}) {
  const prefill = useMemo(() => slotsForItem(item), [item])
  const template = prefill.template
  const settings = useSettings()
  const provider = providerFor()
  const jobs = useGenerationJobs()
  const assets = useAssets()

  const [slots, setSlots] = useState<Slots>(() => ({
    dish: prefill.template === 'restaurant' ? '' : prefill.dish,
    components: prefill.template === 'restaurant' ? '' : prefill.components,
    vessel: prefill.template === 'restaurant' ? 'plate' : prefill.vessel,
    cuisine: prefill.template === 'restaurant' ? prefill.cuisine : '',
  }))
  const [runIds, setRunIds] = useState<string[]>([])
  const [pending, setPending] = useState<Slots | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<AssetId | null>(null)
  const [enlarged, setEnlarged] = useState(false)
  const [alt, setAlt] = useState(titleFor(item))
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [referenceIds, setReferenceIds] = useState<AssetId[]>([])
  const [pickingRef, setPickingRef] = useState(false)
  const [uploading, setUploading] = useState(false)
  /** A photo just uploaded from the studio, awaiting "Use this photo how?". */
  const [uploaded, setUploaded] = useState<Asset | null>(null)
  /** A file dropped on the studio, handed to the upload dialog (§19.3). */
  const [droppedFile, setDroppedFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  /** This session put something in the library that stays after leaving —
   * an uploaded photo, or an option kept as a reference. State, not the
   * promoted ref, so the leave-confirm copy re-renders with it. */
  const [keptInLibrary, setKeptInLibrary] = useState(false)

  /** Mirrors `runIds` for the unmount cleanup, which must see the latest
   * list without re-subscribing on every run. Written only in handlers. */
  const runIdsRef = useRef<string[]>([])
  const abortRef = useRef<AbortController | null>(null)
  /** Seeded on first use, not during render — see `nextSeed`. */
  const seedRef = useRef<number | null>(null)
  const resultsEndRef = useRef<HTMLDivElement>(null)
  /** Options promoted to the library because they were used as references.
   * A ref, not state: the unmount cleanup and `adopt` must see the latest
   * set, and removing one from the tray does not un-promote it. */
  const promotedRef = useRef<Set<AssetId>>(new Set())

  const runs = runIds
    .map((id) => jobs.find((j) => j.id === id))
    .filter((j): j is GenerationJob => j?.status === 'ready')
  const assetById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets])
  const options = runs.flatMap((run, r) =>
    run.variantIds.map((id, v) => ({ id, run, runNumber: r + 1, variantNumber: v + 1 })),
  )
  const chosen = options.find((v) => v.id === selected)
  const latest = runs.at(-1)
  const earlier = runs.slice(0, -1)

  const promptText = promptFor(template, slots, referenceIds.length)
  const unusedCount = options.filter((v) => assetById.get(v.id)?.state !== 'library').length
  const keptAsReference = options.length - unusedCount
  const slotsBlank =
    template === 'restaurant'
      ? slots.cuisine.trim() === ''
      : slots.dish.trim() === '' || slots.components.trim() === ''
  const step = stepOf({ pending: pending !== null, runs: runs.length, selected: chosen !== undefined })

  /* Everything still `ready` is thrown away when the studio goes — see note
   * 3. Only `ready` runs: an adopted run's surviving option is the image the
   * item now points at, and discarding it would delete its bytes. The same
   * goes for options promoted as references. */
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

  // The page behind a full-screen surface should not scroll with it.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  // Follow a new run down, on it starting and on it landing.
  const resultsLength = runIds.length * 2 + (pending ? 1 : 0)
  useEffect(() => {
    if (resultsLength > 0) resultsEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [resultsLength])

  const nextSeed = (): number => {
    // `Math.random()` in render would drift a deterministic provider's
    // output on every re-render; seeded once, then stepped per run.
    seedRef.current ??= Math.floor(Math.random() * 1_000_000)
    const seed = seedRef.current
    seedRef.current = seed + 100
    return seed
  }

  const generate = async (from: Slots, refs: AssetId[] = referenceIds) => {
    if (pending) return
    setError(null)
    setSelected(null)
    const controller = new AbortController()
    abortRef.current = controller
    setPending(from)
    try {
      const id = await startRun(
        {
          itemId: item.id,
          kind: item.kind,
          template,
          slots:
            template === 'restaurant'
              ? { cuisine: from.cuisine }
              : { dish: from.dish, components: from.components, vessel: from.vessel },
          prompt: promptFor(template, from, refs.length),
          brandNames: BRAND_NAMES,
          tags: tagsForItem(item),
          createdBy: item.author,
          seed: nextSeed(),
          // A missing reference throws `MissingReferenceError` before any job
          // exists; its message lands in the error line like any other.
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

  const cancelRun = () => abortRef.current?.abort()

  const addReference = (id: AssetId) =>
    setReferenceIds((r) => (r.includes(id) || r.length >= MAX_REFERENCES ? r : [...r, id]))

  /** An option kept as a reference must outlive its run — see note 3.
   * Promoted now, not at unmount, so the library state is true while the
   * studio is open. */
  const referenceOption = (id: AssetId) => {
    if (!referenceIds.includes(id) && referenceIds.length < MAX_REFERENCES) {
      if (assetById.get(id)?.state !== 'library') adoptAsset(id, alt.trim() || titleFor(item))
      promotedRef.current.add(id)
      setKeptInLibrary(true)
      addReference(id)
    }
  }

  const adopt = async () => {
    if (!chosen || alt.trim().length === 0) return
    adoptAsset(chosen.id, alt.trim())
    await adoptVariant(chosen.run.id, chosen.id, [...promotedRef.current])
    onAdopt(assetRef(chosen.id))
    onClose()
  }

  const requestClose = () => {
    if (runs.length > 0 || pending) setConfirmingClose(true)
    else onClose()
  }

  const stepOption = (delta: number) => {
    if (!chosen) return
    const i = options.findIndex((v) => v.id === chosen.id)
    const next = options[(i + delta + options.length) % options.length]
    if (next) setSelected(next.id)
  }

  // Escape backs out one layer at a time; arrows move between options.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // The upload dialog handles its own Escape (and stops it there, so
        // a half-filled form is never lost from here). The reference picker
        // has no Escape of its own, so it is still closed as the outermost
        // layer — and nothing beneath it reacts.
        if (uploading) return
        if (uploaded) setUploaded(null)
        else if (pickingRef) setPickingRef(false)
        else if (enlarged) setEnlarged(false)
        else if (confirmingClose) setConfirmingClose(false)
        else requestClose()
      } else if (
        chosen &&
        (enlarged || !(e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)))
      ) {
        if (e.key === 'ArrowRight') stepOption(1)
        if (e.key === 'ArrowLeft') stepOption(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const set = <K extends keyof Slots>(key: K, value: Slots[K]) =>
    setSlots((s) => ({ ...s, [key]: value }))

  const overlayOpen = uploading || uploaded !== null || pickingRef || enlarged || confirmingClose
  const generateNow = () => {
    if (!slotsBlank) void generate(slots)
  }

  return (
    <ModalSurface
      role="dialog"
      aria-modal="true"
      aria-label={`Image studio — ${titleFor(item)}`}
      className="fixed inset-0 z-50 flex flex-col bg-background-base"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        // Always prevented, so a stray drop never navigates to the file.
        e.preventDefault()
        if (!overlayOpen) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setDragging(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragging(false)
        // A layer above the studio owns the screen; the upload dialog
        // catches its own drops.
        if (overlayOpen) return
        const file = e.dataTransfer.files[0]
        if (!file) return
        setDroppedFile(file)
        setUploading(true)
      }}
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center border-2 border-dashed border-indicator bg-surface-card/70">
          <p className="text-[15px] font-semibold text-text-primary">Drop to upload</p>
        </div>
      )}

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-divider bg-surface-card px-4 py-2">
        <Button variant="ghost" icon="back" aria-label="Back" onClick={requestClose}>
          <span className="hidden sm:inline">Back</span>
        </Button>
        <span aria-hidden className="h-5 w-px bg-border-divider" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-eyebrow">
            Image studio · {KIND_LABEL[item.kind]}
          </p>
          <h2 className="truncate text-[15px] font-bold leading-5 text-brand-navy">
            {titleFor(item)}
          </h2>
        </div>
        <div className="ml-auto">
          <Stepper current={step} />
        </div>
      </header>

      {/* Which provider is live. Never omitted — see note 2. */}
      <div
        className={clsx(
          'shrink-0 border-b px-4 py-2 text-[12px] leading-snug',
          provider.billable
            ? 'border-status-review-text/30 bg-status-review-fill text-status-review-text'
            : 'border-border-divider bg-surface-white text-text-secondary',
        )}
      >
        {provider.billable ? (
          <>
            <span className="font-semibold">Live provider · {settings.imageModel}.</span> Each run
            generates four images and costs real money.
          </>
        ) : (
          <>
            <span className="font-semibold text-text-primary">Image generation is unavailable.</span>{' '}
            Previews are flat, watermarked placeholders drawn from the prompt and can’t be
            published.
          </>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* ── Brief ──────────────────────────────────────────── */}
        <aside className="flex shrink-0 flex-col border-b border-border-divider bg-surface-card lg:w-[380px] lg:border-b-0 lg:border-r">
          <div className="flex-1 p-5 lg:overflow-y-auto">
            <BriefPanel
              template={template}
              slots={slots}
              onSlot={set}
              onEnter={generateNow}
              substituted={prefill.substituted}
              promptText={promptText}
              referenceIds={referenceIds}
              assetById={assetById}
              onRemoveReference={(id) => setReferenceIds((r) => r.filter((x) => x !== id))}
              onAddReference={() => setPickingRef(true)}
              onUpload={() => setUploading(true)}
            />
          </div>

          <div className="shrink-0 border-t border-border-divider bg-surface-card p-4">
            {error && (
              <Notice tone="error"

                className="mb-2 rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-[12px] text-error-red"
              >
                {error}
              </Notice>
            )}
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                icon="generate"
                className="flex-1"
                onClick={generateNow}
                loading={pending !== null}
                disabled={pending !== null || slotsBlank}
              >
                {pending
                  ? 'Generating…'
                  : runs.length > 0
                    ? `Generate ${VARIANTS_PER_RUN} more`
                    : `Generate ${VARIANTS_PER_RUN} options`}
              </Button>
              {pending && (
                <Button variant="ghost" onClick={cancelRun}>
                  Cancel
                </Button>
              )}
            </div>
            {slotsBlank && !pending && (
              <p className="mt-1.5 text-[11px] text-text-secondary">
                Fill in the description to generate.
              </p>
            )}
          </div>
        </aside>

        {/* ── Options and checks ─────────────────────────────── */}
        <main className="min-h-0 flex-1 lg:overflow-y-auto">
          <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 sm:p-6">
            {runs.length === 0 && !pending && <EmptyOptions />}

            {pending && (
              <section aria-label="Generating" aria-busy="true">
                <div className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-text-primary">
                  Generating {summaryOf(template, pending)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {Array.from({ length: VARIANTS_PER_RUN }, (_, i) => (
                    <div
                      key={i}
                      className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl bg-background-warm"
                    >
                      <span
                        aria-hidden
                        className="absolute inset-0 animate-pulse bg-surface-white"
                        style={{ animationDelay: `${i * 150}ms` }}
                      />
                      <span className="relative text-[11px] font-semibold text-text-secondary">
                        {i === 0 ? 'Generating…' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {latest && !pending && (
              <section aria-label={`Run ${runs.length}`}>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-bold text-text-primary">2 · Compare the options</h3>
                  <span className="min-w-0 flex-1 truncate text-[12px] text-text-secondary">
                    {withReferences(summaryOf(template, slotsFromJob(latest)), latest.referenceIds)}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="vary"
                    onClick={() => void generate(slotsFromJob(latest), latest.referenceIds ?? [])}
                    title="Four new options from the same words and references"
                  >
                    Try again
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {latest.variantIds.map((id, v) => (
                    <OptionTile
                      key={id}
                      id={id}
                      number={v + 1}
                      index={v}
                      seed={
                        assetById.get(id)?.imageSource.kind === 'generated'
                          ? (assetById.get(id)!.imageSource as { seed: number }).seed
                          : undefined
                      }
                      selected={selected === id}
                      simulated={!provider.billable}
                      onSelect={() => setSelected(id)}
                    />
                  ))}
                </div>
              </section>
            )}

            {chosen && (
              <ReviewPanel
                key={chosen.id}
                item={item}
                asset={assetById.get(chosen.id)}
                id={chosen.id}
                number={chosen.variantNumber}
                alt={alt}
                onAlt={setAlt}
                onAdopt={adopt}
                onEnlarge={() => setEnlarged(true)}
                onUseAsReference={() => referenceOption(chosen.id)}
                isReference={referenceIds.includes(chosen.id)}
                referenceFull={referenceIds.length >= MAX_REFERENCES}
              />
            )}

            {earlier.length > 0 && (
              <section aria-label="Earlier runs">
                <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-text-secondary">
                  Earlier runs this session
                </h3>
                <div className="flex flex-col gap-3">
                  {[...earlier].reverse().map((run, i) => {
                    const number = earlier.length - i
                    return (
                      <div key={run.id}>
                        <div className="mb-1 flex items-center gap-2">
                          <span className="text-[12px] font-semibold text-text-primary">
                            Run {number}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[12px] text-text-secondary">
                            {withReferences(summaryOf(template, slotsFromJob(run)), run.referenceIds)}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon="reuse"
                            onClick={() => {
                              setSlots(slotsFromJob(run))
                              setReferenceIds(run.referenceIds ?? [])
                            }}
                            title="Load this run's words and references into the description"
                          >
                            Reuse words
                          </Button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {run.variantIds.map((id, v) => (
                            <OptionTile
                              key={id}
                              id={id}
                              number={v + 1}
                              index={v}
                              seed={undefined}
                              selected={selected === id}
                              simulated={!provider.billable}
                              onSelect={() => setSelected(id)}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
            <div ref={resultsEndRef} />
          </div>
        </main>
      </div>

      {enlarged && chosen && (
        <Lightbox
          id={chosen.id}
          number={chosen.variantNumber}
          total={options.length}
          simulated={!provider.billable}
          onStep={stepOption}
          onClose={() => setEnlarged(false)}
        />
      )}

      {confirmingClose && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <Button variant="plain"
            type="button"
            aria-label="Keep working"
            onClick={() => setConfirmingClose(false)}
            className="absolute inset-0 bg-text-primary/40"
          />
          <div
            role="alertdialog"
            aria-label="Leave the studio?"
            className="relative w-full max-w-sm rounded-2xl border border-border-default bg-surface-card p-5 shadow-raised"
          >
            <h3 className="text-[15px] font-bold text-text-primary">Leave the studio?</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-text-secondary">
              {pending && runs.length === 0
                ? 'The run in progress will be cancelled.'
                : `The ${unusedCount} unused ${unusedCount === 1 ? 'image' : 'images'} from this session will be discarded. ${
                    keptInLibrary || keptAsReference > 0
                      ? 'Photos you uploaded or kept as references stay in the library.'
                      : 'Nothing is added to the library unless you use it.'
                  }`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" autoFocus onClick={() => setConfirmingClose(false)}>
                Keep working
              </Button>
              <Button variant="danger" onClick={onClose}>
                Discard and leave
              </Button>
            </div>
          </div>
        </div>
      )}

      {pickingRef && (
        <AssetPicker
          kind={item.kind}
          mode="reference"
          onPickAsset={(a) => addReference(a.id)}
          onClose={() => setPickingRef(false)}
        />
      )}

      {uploading && (
        <UploadDialog
          title="Upload a photo"
          tags={tagsForItem(item)}
          initialFile={droppedFile ?? undefined}
          onSaved={(a) => {
            setUploaded(a)
            setKeptInLibrary(true)
            setUploading(false)
            setDroppedFile(null)
          }}
          onClose={() => {
            setUploading(false)
            setDroppedFile(null)
          }}
        />
      )}

      {uploaded && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <Button variant="plain"
            type="button"
            aria-label="Close"
            onClick={() => setUploaded(null)}
            className="absolute inset-0 bg-text-primary/40"
          />
          <div
            role="alertdialog"
            aria-label="Use this photo how?"
            className="relative w-full max-w-sm rounded-2xl border border-border-default bg-surface-card p-5 shadow-raised"
          >
            <h3 className="text-[15px] font-bold text-text-primary">Use this photo how?</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-text-secondary">
              It is saved in the library either way.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button
                variant="primary"
                autoFocus
                onClick={() => {
                  onAdopt(assetRef(uploaded.id))
                  onClose()
                }}
              >
                Use as is
              </Button>
              <Button
                variant="secondary"
                icon="media"
                disabled={referenceIds.length >= MAX_REFERENCES}
                onClick={() => {
                  addReference(uploaded.id)
                  setUploaded(null)
                }}
              >
                Use as reference
              </Button>
              <Button variant="ghost" onClick={() => setUploaded(null)}>
                Just keep it in the library
              </Button>
            </div>
          </div>
        </div>
      )}
    </ModalSurface>
  )
}
