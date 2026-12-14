import { ModalSurface, Button, Field, Input, Segmented, Textarea } from '@/components/ui'
import { useState } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import type { ContentItem } from '@/models/content'
import { type Asset, type AssetId, assetRef } from '@/models/asset'

import { AppImage } from '@/components/AppImage'

import { SelectedCheck } from '@/components/ui/SelectedCheck'
import { checksFor } from '@/lib/imageProvenance'
import { MAX_REFERENCES } from '@/state/generationStore'
import { OUTPUT_HEIGHT, OUTPUT_WIDTH } from '@/lib/imageProvider/types'
import { VARIANTS_PER_RUN } from '@/models/generation'
import { AppIcons, type IconName } from '@/theme/icons'
import { SELECTED_CHIP } from '@/theme/stateClasses'
import {
  EYE_CHECKS,
  STEPS,
  cameraLabel,
  type Slots,
  type StudioStep,
} from '@/components/studio/studioHelpers'
import type { Vessel } from '@/lib/prompt'

export function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  return <HugeiconsIcon icon={AppIcons[name]} size={size} strokeWidth={1.8} />
}

/**
 * Where you are in the four steps. Derived from what is on screen, so it can
 * never disagree with it — and it is a list with `aria-current`, not a
 * progress bar, because the steps are places you can go back to, not a
 * percentage that only moves forward.
 */
export function Stepper({ current }: { current: StudioStep }) {
  const at = STEPS.findIndex((s) => s.id === current)
  return (
    <ol aria-label="Steps" className="flex items-center gap-1 text-[12px]">
      {STEPS.map((s, i) => {
        const state = i < at ? 'done' : i === at ? 'current' : 'todo'
        return (
          <li key={s.id} className="flex items-center gap-1" aria-current={state === 'current' ? 'step' : undefined}>
            {i > 0 && <span aria-hidden className="h-px w-3 bg-border-default sm:w-5" />}
            <span
              className={clsx(
                'flex h-6 items-center gap-1.5 rounded-full px-2 font-semibold',
                state === 'current' && SELECTED_CHIP,
                state === 'done' && 'text-text-primary',
                state === 'todo' && 'text-text-tertiary',
              )}
            >
              <span
                aria-hidden
                className={clsx(
                  'flex size-4 items-center justify-center rounded-full text-[10px] tabular-nums',
                  state === 'current' ? 'bg-surface-card text-text-primary' : 'border border-current',
                )}
              >
                {state === 'done' ? <Icon name="check" size={10} /> : i + 1}
              </span>
              <span className={clsx(state !== 'current' && 'hidden sm:inline')}>{s.label}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Step 1 — describe the picture.
 *
 * The three slots of `AI-IMAGERY.md` are ordinary labelled fields now. They
 * used to be highlighted words inside a sentence, which read nicely and hid
 * the one thing a first-time user needs to know: *which parts can I change?*
 * Fields answer that by existing. The fixed part of the prompt is still not
 * editable — it is shown, read-only, behind "See the full prompt".
 */
export function BriefPanel({
  template,
  slots,
  onSlot,
  onEnter,
  substituted,
  promptText,
  referenceIds,
  assetById,
  onRemoveReference,
  onAddReference,
  onUpload,
}: {
  template: string
  slots: Slots
  onSlot: <K extends keyof Slots>(key: K, value: Slots[K]) => void
  onEnter: () => void
  substituted: string[]
  promptText: string
  referenceIds: AssetId[]
  assetById: Map<AssetId, Asset>
  onRemoveReference: (id: AssetId) => void
  onAddReference: () => void
  onUpload: () => void
}) {
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') onEnter()
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-[15px] font-bold text-text-primary">1 · Describe the picture</h3>
        <p className="mt-0.5 text-[12px] leading-relaxed text-text-secondary">
          Filled in from the record. Fix anything that is wrong, then generate.
        </p>
      </div>

      {template === 'restaurant' ? (
        <Field label="Cuisine" hint="The kind of place — never a chain's name.">
          <Input value={slots.cuisine} onChange={(e) => onSlot('cuisine', e.target.value)} onKeyDown={onKey} />
        </Field>
      ) : (
        <>
          <Field label="Dish" hint="The title, without marketing language.">
            <Input value={slots.dish} onChange={(e) => onSlot('dish', e.target.value)} onKeyDown={onKey} />
          </Field>
          <Field label="Main components" hint="What is visibly on the plate, with honest quantities.">
            <Textarea
              rows={2}
              className="resize-none"
              value={slots.components}
              onChange={(e) => onSlot('components', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  onEnter()
                }
              }}
            />
          </Field>
          <div>
            <p className="mb-1 text-[12px] font-semibold text-text-primary">Served in a</p>
            <Segmented<Vessel>
              label="Vessel"
              value={slots.vessel}
              onChange={(v) => onSlot('vessel', v)}
              options={[
                { value: 'bowl', label: 'Bowl' },
                { value: 'plate', label: 'Plate' },
              ]}
            />
            <p className="mt-1 text-[11px] text-text-secondary">
              {cameraLabel(template, slots.vessel)} — set by the house style, not chosen.
            </p>
          </div>
        </>
      )}

      {substituted.length > 0 && (
        /* Shown, never silent: the editor needs to see what was actually
           asked to run the fidelity check. */
        <p className="text-[11px] text-text-secondary">
          Brand removed: <span className="line-through">{substituted.join(', ')}</span> — replaced
          with the cuisine, because naming a chain asks the model to depict a real company&rsquo;s
          food.
        </p>
      )}

      <div>
        <p className="mb-1.5 text-[12px] font-semibold text-text-primary">
          Reference photos <span className="font-light text-text-secondary">· optional</span>
        </p>
        {referenceIds.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {referenceIds.map((id) => (
              <div key={id} className="relative">
                {assetById.has(id) ? (
                  <AppImage
                    src={assetRef(id)}
                    alt={assetById.get(id)?.alt || 'Reference image'}
                    className="aspect-[4/3] w-16 rounded-md border border-border-default object-cover"
                  />
                ) : (
                  <span className="flex aspect-[4/3] w-16 items-center justify-center rounded-md border border-dashed border-border-default px-1 text-center text-[10px] leading-tight text-text-secondary">
                    Reference deleted
                  </span>
                )}
                <Button variant="plain"
                  type="button"
                  aria-label="Remove reference"
                  onClick={() => onRemoveReference(id)}
                  className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-border-strong bg-surface-card text-text-primary shadow-raised"
                >
                  <Icon name="close" size={11} />
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {referenceIds.length < MAX_REFERENCES ? (
            <Button variant="secondary" size="sm" icon="media" onClick={onAddReference}>
              From library
            </Button>
          ) : (
            <span className="self-center text-[11px] text-text-secondary">
              {MAX_REFERENCES} of {MAX_REFERENCES} references
            </span>
          )}
          <Button variant="secondary" size="sm" icon="import" onClick={onUpload}>
            Upload a photo
          </Button>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-text-secondary">
          A reference sets the subject and arrangement only. Light, backdrop, camera and props stay
          in the house style.
        </p>
      </div>

      <details className="rounded-xl border border-border-divider bg-surface-white p-3">
        <summary className="cursor-pointer text-[12px] font-semibold text-text-secondary">
          See the full prompt
        </summary>
        <p className="mb-2 mt-2 text-[11px] text-text-secondary">
          Fixed by the design brief (AI-IMAGERY.md). Only the fields above can change it.
        </p>
        <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[11px] leading-relaxed text-text-secondary">
          {promptText}
        </pre>
      </details>
    </div>
  )
}

export function SimulatedChip() {
  return (
    <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-surface-card/90 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-text-secondary">
      Simulated
    </span>
  )
}

/**
 * One generated option. A toggle (`aria-pressed`), not a link into a modal:
 * choosing is a comparison, and a comparison needs the other options still
 * on screen. The number is what a person says aloud ("two looks right").
 */
export function OptionTile({
  id,
  number,
  seed,
  selected,
  simulated,
  index,
  onSelect,
}: {
  id: AssetId
  number: number
  seed: number | undefined
  selected: boolean
  simulated: boolean
  index: number
  onSelect: () => void
}) {
  return (
    <Button variant="plain"
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Option ${number}${seed !== undefined ? `, seed ${seed}` : ''}`}
      style={{ animationDelay: `${index * 90}ms` }}
      className={clsx(
        'group relative animate-reveal overflow-hidden rounded-xl bg-background-warm text-left outline-none ring-focus ring-offset-2 focus-visible:ring-2 motion-reduce:animate-none',
        selected && 'ring-2 ring-indicator ring-offset-2',
      )}
    >
      <AppImage
        src={assetRef(id)}
        alt={`Option ${number}`}
        className={clsx(
          'aspect-[4/3] w-full object-cover transition-[transform,opacity] duration-300 motion-reduce:transition-none',
          selected ? 'opacity-100' : 'opacity-90 group-hover:opacity-100',
        )}
      />
      {simulated && <SimulatedChip />}
      <span
        className={clsx(
          'pointer-events-none absolute bottom-2 left-2 flex h-6 items-center gap-1 rounded-md px-2 text-[12px] font-bold tabular-nums',
          selected ? SELECTED_CHIP : 'bg-surface-card/90 text-text-primary',
        )}
      >
        {selected && <SelectedCheck />}
        Option {number}
      </span>
    </Button>
  )
}

/**
 * Steps 3 and 4 — check it, then use it.
 *
 * Sits under the options rather than replacing them, so choosing between two
 * is a click and not a round trip through a modal.
 *
 * **The ticks are a gate, not a record.** `imageProvenance.checksFor` has
 * always been a plain list on purpose: a checkbox nobody persists resets the
 * moment you navigate, so it looks like evidence of review while being
 * nothing of the kind. These keep that honesty — they only decide whether
 * the button is enabled *now*, they say so, and the reviewer still runs the
 * full list at review.
 */
export function ReviewPanel({
  item,
  asset,
  id,
  number,
  alt,
  onAlt,
  onAdopt,
  onEnlarge,
  onUseAsReference,
  isReference,
  referenceFull,
  label = `option ${number}`,
}: {
  item: ContentItem
  asset: Asset | undefined
  id: AssetId
  number: number
  alt: string
  onAlt: (v: string) => void
  onAdopt: () => void
  onEnlarge: () => void
  onUseAsReference: () => void
  isReference: boolean
  referenceFull: boolean
  /** What to call the thing being checked; "option 2" in the dialog, "image" in the Studio. */
  label?: string
}) {
  const checks = checksFor(item, asset).filter((c) => EYE_CHECKS.includes(c.label))
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  const altMissing = alt.trim().length === 0
  const allTicked = checks.every((c) => ticked.has(c.label))
  const ready = allTicked && !altMissing

  const toggle = (label: string) =>
    setTicked((s) => {
      const next = new Set(s)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })

  return (
    <section
      aria-label={`Check ${label}`}
      className="rounded-2xl bg-surface-card p-4 shadow-raised sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[15px] font-bold text-text-primary">
          3 · Check {label}
        </h3>
        <Button variant="ghost" size="sm" icon="expand" onClick={onEnlarge}>
          View full size
        </Button>
      </div>

      <div className="mt-3">
        <p className="mb-1.5 text-[12px] font-semibold text-text-primary">
          Where it will be cropped
        </p>
        {/* The app shows this image at 4:3 on cards, 1:1 in lists and 16:9 on
            wide heroes. A dish that survives all three is the crop-safety
            check, shown instead of described. */}
        <div className="grid grid-cols-[2fr_1fr_2.4fr] items-end gap-2">
          {[
            { label: '4:3 card', cls: 'aspect-[4/3]' },
            { label: '1:1 list', cls: 'aspect-square' },
            { label: '16:9 banner', cls: 'aspect-video' },
          ].map((c) => (
            <figure key={c.label}>
              <div className={clsx('overflow-hidden rounded-md border border-border-default bg-background-warm', c.cls)}>
                <AppImage src={assetRef(id)} alt="" className="h-full w-full object-cover" />
              </div>
              <figcaption className="mt-1 text-[11px] text-text-secondary">{c.label}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="mb-1.5 text-[12px] font-semibold text-text-primary">
          Confirm you have looked for
        </legend>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.label}>
              <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-snug">
                <Input unstyled
                  type="checkbox"
                  checked={ticked.has(c.label)}
                  onChange={() => toggle(c.label)}
                  className="mt-0.5 size-4 shrink-0 accent-control-on"
                />
                <span>
                  <span className="font-semibold text-text-primary">{c.label}.</span>{' '}
                  <span className="text-text-secondary">{c.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-text-secondary">
          This is your sign-off before using the image. It is not saved — the reviewer runs the full
          checklist again.
        </p>
      </fieldset>

      <div className="mt-4">
        <label htmlFor="studio-alt" className="mb-1 block text-[12px] font-semibold text-text-primary">
          Alt text <span className="font-light text-text-secondary">· required</span>
        </label>
        <Textarea
          id="studio-alt"
          value={alt}
          onChange={(e) => onAlt(e.target.value)}
          rows={2}
          className="resize-none"
        />
        <p className="mt-1 text-[11px] text-text-secondary">
          Describes the image for anyone who cannot see it — the one thing the model cannot supply.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-divider pt-4">
        <Button variant="primary" onClick={onAdopt} disabled={!ready}>
          4 · Use {label}
        </Button>
        <Button variant="secondary" icon="media" onClick={onUseAsReference} disabled={isReference || referenceFull}>
          {isReference ? 'Already a reference' : 'Use as reference'}
        </Button>
        <p className="w-full text-[11px] text-text-secondary sm:ml-auto sm:w-auto">
          {ready
            ? 'The other options from this session are discarded.'
            : altMissing
              ? 'Add alt text to continue.'
              : 'Tick each check to continue.'}
        </p>
      </div>
    </section>
  )
}

export function Lightbox({
  id,
  number,
  total,
  simulated,
  onStep,
  onClose,
}: {
  id: AssetId
  number: number
  total: number
  simulated: boolean
  onStep: (delta: number) => void
  onClose: () => void
}) {
  return (
    <ModalSurface
      role="dialog"
      aria-modal="true"
      aria-label={`Option ${number} at full size`}
      className="fixed inset-0 z-[60] flex flex-col bg-surface-white"
    >
      <div className="flex shrink-0 items-center gap-2 px-4 py-3">
        <Button variant="ghost" icon="close" onClick={onClose} autoFocus>
          Close
        </Button>
        <span className="ml-auto text-[12px] font-semibold tabular-nums text-text-secondary">
          Option {number} of {total} · {OUTPUT_WIDTH}×{OUTPUT_HEIGHT}
        </span>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 lg:px-16">
        <div className="relative max-h-full w-full max-w-5xl overflow-hidden rounded-2xl bg-background-warm">
          <AppImage
            src={assetRef(id)}
            alt={`Option ${number}`}
            className="aspect-[4/3] max-h-[calc(100dvh-7rem)] w-full object-contain"
          />
          {simulated && <SimulatedChip />}
        </div>
        {total > 1 &&
          (['previous', 'next'] as const).map((direction) => (
            <Button variant="plain"
              key={direction}
              type="button"
              onClick={() => onStep(direction === 'next' ? 1 : -1)}
              aria-label={`${direction === 'next' ? 'Next' : 'Previous'} option`}
              className={clsx(
                'absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border-strong bg-surface-card text-text-primary shadow-raised outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus lg:flex',
                direction === 'next' ? 'right-3' : 'left-3',
              )}
            >
              <Icon name={direction === 'next' ? 'next' : 'back'} size={18} />
            </Button>
          ))}
      </div>
    </ModalSurface>
  )
}

export function EmptyOptions() {
  return (
    <div className="flex flex-col items-center py-8 text-center sm:py-12">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-background-warm text-text-primary">
        <Icon name="generate" size={24} />
      </span>
      <h3 className="text-[22px] font-bold leading-7 text-text-primary">
        Four options, then you choose
      </h3>
      <ol className="mt-3 max-w-sm space-y-1.5 text-left text-[13px] leading-relaxed text-text-secondary">
        <li>
          <span className="font-semibold text-text-primary">1.</span> Check the description on the
          left.
        </li>
        <li>
          <span className="font-semibold text-text-primary">2.</span> Generate {VARIANTS_PER_RUN}{' '}
          options in the house style.
        </li>
        <li>
          <span className="font-semibold text-text-primary">3.</span> Click one to check it against
          the record and see how it crops.
        </li>
        <li>
          <span className="font-semibold text-text-primary">4.</span> Use it — the rest are
          discarded.
        </li>
      </ol>
      <div className="mt-6 grid w-full max-w-xl grid-cols-2 gap-2">
        {Array.from({ length: VARIANTS_PER_RUN }, (_, i) => (
          <div
            key={i}
            className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-border-default text-[12px] font-semibold tabular-nums text-text-secondary"
          >
            {i + 1}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[11px] text-text-secondary">
        4:3 · {OUTPUT_WIDTH}×{OUTPUT_HEIGHT}
      </p>
    </div>
  )
}
