import { ModalSurface, Button, Field, Input, Select } from '@/components/ui'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'

import { setFilters, useFilters } from '@/state/filtersStore'
import {
  FAMILY_OF,
  FILTER_LABEL,
  type FilterFamily,
  type FilterKey,
  type GlobalFilters,
} from '@/lib/metrics/filter'
import {
  DEFAULT_RANGE,
  NOW_MS,
  RANGES,
  RANGE_LABEL,
  isoDay,
  preset,
  rangeLabel,
  rangeLength,
  windowStart,
  type Range,
} from '@/lib/metrics/window'

/**
 * Every filter in one dialog (2026-11-01).
 *
 * A modal, at the client's request: the page keeps a single "Filters" button
 * and a row of what is currently applied, and everything that can be changed
 * lives here — the date range first, then the cuts that apply to this page.
 *
 * Changes are staged in a draft and only applied with "Apply", so the page
 * behind does not reflow on every click and "Cancel" really does cancel.
 * Applying writes the draft to the shared filter store, which mirrors it to
 * the address bar like before.
 */

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const LONG_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "30 days", or "1 Aug – 31 Aug 2026" for a custom window. */
export function friendlyRange(r: Range): string {
  if (r.kind === 'preset') return rangeLabel(r)
  const from = new Date(`${r.from}T00:00:00Z`)
  const to = new Date(`${r.to}T00:00:00Z`)
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear()
  return `${(sameYear ? SHORT_DATE : LONG_DATE).format(from)} – ${LONG_DATE.format(to)}`
}

export const isDefaultRange = (r: Range): boolean =>
  r.kind === 'preset' && DEFAULT_RANGE.kind === 'preset' && r.days === DEFAULT_RANGE.days

/** Calendar shortcuts, as custom windows ending no later than the last day of
 * data (the metrics clamp the end, so "this month" never draws an empty tail). */
function calendarShortcuts(): { id: string; label: string; from: string; to: string }[] {
  const now = new Date(NOW_MS)
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  return [
    { id: 'month', label: 'This month', from: iso(new Date(Date.UTC(y, m, 1))), to: iso(now) },
    {
      id: 'last-month',
      label: 'Last month',
      from: iso(new Date(Date.UTC(y, m - 1, 1))),
      to: iso(new Date(Date.UTC(y, m, 0))),
    },
    { id: 'ytd', label: 'This year so far', from: iso(new Date(Date.UTC(y, 0, 1))), to: iso(now) },
  ]
}

export type RangeChoice = { id: string; label: string }

/** Every date window offered in a dropdown: the presets, the calendar shortcuts and a custom range. */
export function rangeChoices(): RangeChoice[] {
  return [
    ...RANGES.map((d) => ({ id: `p${d}`, label: `Last ${RANGE_LABEL[d]}` })),
    ...calendarShortcuts().map((c) => ({ id: c.id, label: c.label })),
    { id: 'custom', label: 'Custom range…' },
  ]
}

/** Which dropdown option describes this window. */
export function choiceOf(r: Range): string {
  if (r.kind === 'preset') return `p${r.days}`
  const match = calendarShortcuts().find((c) => c.from === r.from && c.to === r.to)
  return match ? match.id : 'custom'
}

/** The window a dropdown option stands for. `current` seeds a custom range. */
export function rangeFromChoice(id: string, current: Range): Range {
  if (id.startsWith('p')) return preset(Number(id.slice(1)) as (typeof RANGES)[number])
  const shortcut = calendarShortcuts().find((c) => c.id === id)
  if (shortcut) return { kind: 'custom', from: shortcut.from, to: shortcut.to }
  return current.kind === 'custom' ? current : { kind: 'custom', from: isoDay(windowStart(current)), to: isoDay(NOW_MS) }
}

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const FAMILY_TITLE: Record<FilterFamily, { title: string; hint: string }> = {
  audience: { title: 'People', hint: 'Who is using the app' },
  catalogue: { title: 'Content', hint: 'Which recipes and fast hacks' },
}

type Draft = Pick<GlobalFilters, 'range'> & Partial<Record<FilterKey, string | null>>

export function FilterModal({
  keys,
  showRange,
  options,
  onClose,
}: {
  /** The cuts this page understands, in display order. */
  keys: FilterKey[]
  showRange: boolean
  options: Record<FilterKey, { value: string; label: string }[]>
  onClose: () => void
}) {
  const filters = useFilters()
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)

  const [draft, setDraft] = useState<Draft>(() => ({
    range: filters.range,
    ...Object.fromEntries(keys.map((k) => [k, filters[k]])),
  }))
  const customDraft = draft.range.kind === 'custom' ? draft.range : null
  const [from, setFrom] = useState(customDraft?.from ?? isoDay(windowStart(draft.range)))
  const [to, setTo] = useState(customDraft?.to ?? isoDay(NOW_MS))
  const invalid = from > to

  const chosen = keys.filter((k) => draft[k] != null).length + (isDefaultRange(draft.range) ? 0 : 1)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[data-ui=select][aria-expanded=true]')) onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [onClose])

  const sections = useMemo(
    () =>
      (['audience', 'catalogue'] as FilterFamily[])
        .map((fam) => ({ fam, keys: keys.filter((k) => FAMILY_OF[k] === fam) }))
        .filter((s) => s.keys.length > 0),
    [keys],
  )

  const pickRange = (range: Range) => {
    setDraft((d) => ({ ...d, range }))
    if (range.kind === 'custom') {
      setFrom(range.from)
      setTo(range.to)
    }
  }

  const apply = () => {
    let range = draft.range
    // Dates typed but not "set" are taken as the window, so pressing Apply is enough.
    if (customDraft && (customDraft.from !== from || customDraft.to !== to) && !invalid) {
      range = { kind: 'custom', from, to }
    }
    setFilters({
      range,
      ...Object.fromEntries(keys.map((k) => [k, draft[k] ?? null])),
    } as Partial<GlobalFilters>)
    onClose()
  }

  const clearAll = () => {
    setDraft({ range: DEFAULT_RANGE, ...Object.fromEntries(keys.map((k) => [k, null])) })
    setFrom(isoDay(windowStart(DEFAULT_RANGE)))
    setTo(isoDay(NOW_MS))
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <Button variant="plain"
        type="button"
        aria-label="Close filters"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-text-primary/40"
      />
      <ModalSurface
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative z-10 flex max-h-[90vh] w-full flex-col rounded-t-2xl border border-border-default bg-surface-card shadow-raised outline-none sm:max-h-[85vh] sm:w-[640px] sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border-divider px-6 py-4">
          <div>
            <h2 id={titleId} className="text-[18px] font-bold tracking-[-0.02em] text-brand-navy">
              Filters
            </h2>
            <p className="mt-0.5 text-[12px] text-text-secondary">
              {chosen === 0
                ? 'Showing everything. Pick what you want to narrow down.'
                : `${chosen} ${chosen === 1 ? 'choice' : 'choices'} selected. Nothing changes until you apply.`}
            </p>
          </div>
          <Button variant="plain"
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
          >
            <HugeiconsIcon icon={AppIcons.close} size={16} strokeWidth={2} />
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {showRange && (
            <section aria-labelledby={`${titleId}-date`} className="mb-6">
              <h3 id={`${titleId}-date`} className="text-[14px] font-bold text-text-primary">
                Date
              </h3>
              <p className="mb-3 text-[12px] text-text-secondary">
                {draft.range.kind === 'preset' ? `Showing the last ${rangeLength(draft.range)} days` : `Showing ${friendlyRange(draft.range)} · ${rangeLength(draft.range)} days`}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Date range">
                  <Select
                    value={choiceOf(draft.range)}
                    onChange={(e) => pickRange(rangeFromChoice(e.target.value, draft.range))}
                  >
                    {rangeChoices().map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {choiceOf(draft.range) === 'custom' && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="From">
                    <Input
                      type="date"
                      value={from}
                      max={to}
                      onChange={(e) => {
                        setFrom(e.target.value)
                        if (e.target.value <= to) pickRange({ kind: 'custom', from: e.target.value, to })
                      }}
                    />
                  </Field>
                  <Field label="To">
                    <Input
                      type="date"
                      value={to}
                      min={from}
                      onChange={(e) => {
                        setTo(e.target.value)
                        if (from <= e.target.value) pickRange({ kind: 'custom', from, to: e.target.value })
                      }}
                    />
                  </Field>
                </div>
              )}
              {invalid && (
                <p className="mt-1.5 text-[12px] text-error-red">
                  The start date must not be after the end date.
                </p>
              )}
            </section>
          )}

          {sections.map(({ fam, keys: famKeys }) => (
            <section key={fam} className="mb-6 last:mb-0">
              <div className="mb-3 border-b border-border-divider pb-2">
                <h3 className="text-[14px] font-bold text-text-primary">{FAMILY_TITLE[fam].title}</h3>
                <p className="text-[12px] text-text-secondary">{FAMILY_TITLE[fam].hint}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {famKeys.map((key) => (
                  <Field key={key} label={FILTER_LABEL[key]}>
                    <Select
                      value={draft[key] ?? ''}
                      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value === '' ? null : e.target.value }))}
                    >
                      <option value="">Any</option>
                      {options[key].map((o) => (
                        <option key={o.value} value={o.value}>
                          {cap(o.label)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-border-divider px-6 py-4">
          <Button variant="ghost" size="md" onClick={clearAll} disabled={chosen === 0}>
            Clear all
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="md" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={apply} disabled={invalid}>
              Apply{chosen > 0 ? ` (${chosen})` : ''}
            </Button>
          </div>
        </footer>
      </ModalSurface>
    </div>,
    document.body,
  )
}
