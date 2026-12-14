import { Input, Select } from "@/components/ui/Field"
import { useEffect, useId, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { FilterBar, useFilterUrlSync } from '@/components/chart/FilterBar'
import { Badge, Button, Chip } from '@/components/ui'
import { AppIcons } from '@/theme/icons'
import {
  SORT_OPTIONS,
  SOURCE_OPTIONS,
  USAGE_OPTIONS,
  activeLibraryCutCount,
  type ChipCounts,
  type MediaCuts,
} from '@/screens/media/mediaCuts'

const PILL = 'rounded-full border border-border-default bg-surface-card'

/**
 * The library's controls, down to what is needed to find an image.
 *
 * One row: a search, a single "Filters" menu, a sort, and how many images
 * there are. Source, usage and missing-alt-text — nine chips on the page
 * before — live inside the menu with their counts, and a filter you have set
 * shows as one removable chip beneath, so you can always see what is hiding
 * images without the options themselves taking up the page.
 *
 * Catalogue filters (author, category…) are set elsewhere in the console and
 * apply here too; the control for them appears only while one is active, so
 * the default page has exactly one filter button.
 */
export function MediaFilters({
  cuts,
  counts,
  total,
  shown,
  catalogueActive,
  selectMode,
  showClear,
  onPatch,
}: {
  cuts: MediaCuts
  counts: ChipCounts
  /** Images in the library, and how many survive the cuts. */
  total: number
  shown: number
  catalogueActive: boolean
  selectMode: boolean
  /** Off while the filtered empty state is showing its own Clear, so there
   * is never two identical buttons on screen. */
  showClear: boolean
  /** `null` or `''` removes the param. */
  onPatch: (next: Record<string, string | null>) => void
}) {
  /** The address bar and the filters stay in step even while the catalogue
   * filter control itself is not on screen. */
  useFilterUrlSync()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const active = activeLibraryCutCount(cuts)

  /** The field keeps what was typed (trailing space included); the URL keeps
   * it trimmed. When the URL changes from elsewhere — Clear — the field
   * follows. Adjusted during render, not from an effect. */
  const [text, setText] = useState(cuts.q)
  const [seenQ, setSeenQ] = useState(cuts.q)
  if (seenQ !== cuts.q) {
    setSeenQ(cuts.q)
    if (text.trim() !== cuts.q) setText(cuts.q)
  }
  /** Spaces alone never reach the URL, so nothing else would offer to clear
   * them — but the box is not empty, so Clear shows. */
  const residue = cuts.q === '' && text !== '' && text.trim() === ''

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const sourceLabel = SOURCE_OPTIONS.find((o) => o.value === cuts.source)?.label
  const usageLabel = USAGE_OPTIONS.find((o) => o.value === cuts.usage)?.label

  const chips: { key: string; label: string; clear: Record<string, string | null> }[] = [
    ...(cuts.source !== 'all' ? [{ key: 'source', label: sourceLabel ?? cuts.source, clear: { source: null } }] : []),
    ...(cuts.usage !== 'all' ? [{ key: 'usage', label: usageLabel ?? cuts.usage, clear: { usage: null } }] : []),
    ...(cuts.alt === 'missing' ? [{ key: 'alt', label: 'Missing alt text', clear: { alt: null } }] : []),
  ]

  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-center gap-2">
        <div
          className={`${PILL} flex h-10 min-w-0 basis-full items-center gap-2.5 px-4 focus-within:border-focus focus-within:ring-[3px] focus-within:ring-focus/15 sm:flex-1 sm:basis-auto md:max-w-sm md:flex-none md:basis-80`}
        >
          <HugeiconsIcon icon={AppIcons.search} size={16} strokeWidth={1.8} className="shrink-0 text-text-secondary" aria-hidden />
          <Input unstyled
            type="search"
            aria-label="Search images"
            placeholder="Search images"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              onPatch({ q: e.target.value.trim() })
            }}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-tertiary"
          />
        </div>

        <div ref={wrap} className="relative">
          <Button variant="plain"
            type="button"
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => setOpen((o) => !o)}
            className={`${PILL} flex h-10 items-center gap-2 px-4 text-[13px] font-semibold text-text-primary outline-none transition-[background-color,transform] hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.97]`}
          >
            Filters
            {active > 0 && <Badge variant="count">{active}</Badge>}
          </Button>
          {open && (
            <div
              id={menuId}
              role="group"
              aria-label="Image filters"
              className="absolute left-0 top-12 z-30 w-[min(22rem,calc(100vw-2rem))] animate-pop rounded-2xl border border-border-default bg-surface-card p-4 shadow-raised"
            >
              <Group
                label="Where it came from"
                aria="Source"
                options={SOURCE_OPTIONS}
                value={cuts.source}
                counts={counts.source}
                onPick={(v) => onPatch({ source: v === 'all' ? null : v })}
              />
              <div className="my-3 h-px bg-border-divider" />
              <Group
                label="Whether it is used"
                aria="Usage"
                options={USAGE_OPTIONS}
                value={cuts.usage}
                counts={counts.usage}
                onPick={(v) => onPatch({ usage: v === 'all' ? null : v })}
              />
              <div className="my-3 h-px bg-border-divider" />
              <Chip
                icon="alert"
                selected={cuts.alt === 'missing'}
                count={counts.missingAlt}
                onClick={() => onPatch({ alt: cuts.alt === 'missing' ? null : 'missing' })}
              >
                Missing alt text
              </Chip>
            </div>
          )}
        </div>

        <Select unstyled
          aria-label="Sort"
          value={cuts.sort}
          onChange={(e) => onPatch({ sort: e.target.value === 'newest' ? null : e.target.value })}
          className={`${PILL} h-10 cursor-pointer px-4 text-[13px] font-semibold text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus`}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>

        <p className="ml-auto text-[12px] tabular-nums text-text-secondary" aria-live="polite">
          {shown === total ? `${total} ${total === 1 ? 'image' : 'images'}` : `${shown} of ${total} images`}
        </p>
      </div>

      {(chips.length > 0 || residue || catalogueActive) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <Button variant="plain"
              key={c.key}
              type="button"
              aria-label={`Remove filter: ${c.label}`}
              onClick={() => onPatch(c.clear)}
              className="flex h-7 animate-pop items-center gap-1.5 rounded-full bg-background-warm px-3 text-[12px] font-semibold text-text-primary outline-none transition-[background-color,transform] hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus active:scale-95"
            >
              {c.label}
              <span aria-hidden className="text-text-secondary">
                ✕
              </span>
            </Button>
          ))}
          {catalogueActive && <FilterBar families={['catalogue']} showRange={false} exclude={['status', 'diet']} inline />}
          {showClear && (active > 0 || residue) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setText('')
                onPatch({ source: null, usage: null, alt: null, q: null })
              }}
            >
              Clear library filters
            </Button>
          )}
        </div>
      )}
      <span className="sr-only">{selectMode ? 'Select mode: Enter selects, X toggles.' : ''}</span>
    </div>
  )
}

function Group<V extends string>({
  label,
  aria,
  options,
  value,
  counts,
  onPick,
}: {
  label: string
  aria: string
  options: { value: V; label: string }[]
  value: V
  counts: Record<V, number>
  onPick: (v: V) => void
}) {
  return (
    <div>
      <p className="mb-2 text-[12px] font-semibold text-text-secondary">{label}</p>
      <div role="radiogroup" aria-label={aria} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip key={o.value} radio selected={value === o.value} count={counts[o.value]} onClick={() => onPick(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}
