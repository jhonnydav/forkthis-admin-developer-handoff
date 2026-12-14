import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge, Button, Chip, Select } from '@/components/ui'
import {
  FILTER_PARAM_KEYS,
  clearCuts,
  clearFilter,
  hydrateFromSearch,
  setRange,
  toSearchParams,
  useFilters,
} from '@/state/filtersStore'
import { AUDIENCE_KEYS, CATALOGUE_KEYS, activeFilterChips, valueLabel, type FilterFamily, type FilterKey, COHORT_OPTIONS, GOAL_OPTIONS, USAGE_OPTIONS } from '@/lib/metrics/filter'

import { COUNTRIES, ENTRY_POINTS, PLATFORMS } from '@/lib/metrics/audienceOptions'
import { useContentItems } from '@/state/contentStore'
import { categoryFor } from '@/lib/contentDisplay'
import { FilterModal, choiceOf, isDefaultRange, rangeChoices, rangeFromChoice } from '@/components/chart/FilterModal'
import { DEFAULT_RANGE } from '@/lib/metrics/window'

/**
 * Keeps the global filters and the address bar describing the same thing.
 *
 * Split out of `FilterBar` so a screen that shows filters in its own way (the
 * Studio library's single Filters menu) still gets a linkable URL — and, more
 * to the point, does not lose a filter set elsewhere: the first mount reads
 * the URL into the store, so a screen that skipped this would wipe whatever
 * the store held the moment some other control mounted.
 */
export function useFilterUrlSync(): void {
  const filters = useFilters()
  const navigate = useNavigate()
  const location = useLocation()

  // Read a pasted or reloaded URL once...
  useEffect(() => {
    hydrateFromSearch(window.location.search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * ...then mirror the store back out, so the address always describes what
   * is on screen and the view can be linked.
   *
   * Merged into the existing query rather than replacing it. The content list
   * owns `view`, `sort`, `dir` and `q` in the same query string; a wholesale
   * replace wiped them on every filter change — and the resulting navigate
   * churn also closed the filter menu the moment it opened.
   */
  useEffect(() => {
    const merged = new URLSearchParams(location.search)
    for (const key of FILTER_PARAM_KEYS) merged.delete(key)
    for (const [k, v] of toSearchParams(filters)) merged.set(k, v)

    const next = merged.toString()
    const current = location.search.replace(/^\?/, '')
    if (next !== current) {
      navigate({ pathname: location.pathname, search: next }, { replace: true })
    }
  }, [filters, location.pathname, location.search, navigate])
}

/**
 * The console's one filter bar.
 *
 * `families` says which filters this page understands. Offering a filter
 * where it does nothing is worse than omitting it — the reader sets it,
 * nothing moves, and they conclude the console is broken. So Content
 * Management shows catalogue cuts, the analytics pages show audience cuts,
 * and Content Performance shows both, because it genuinely joins them.
 *
 * State is global regardless of what a page displays, so a cut set on one
 * page still applies on the next. Every active cut is announced as a chip,
 * and a cut belonging to a family this page cannot show is still reported
 * rather than hidden — see `otherFamilyCount`.
 */
export function FilterBar({
  families = ['audience'],
  showRange = true,
  exclude = [],
  inline = false,
  compact = false,
}: {
  families?: FilterFamily[]
  showRange?: boolean
  /**
   * Keys inside a shown family that this page still cannot honour. The
   * Review Queue shows catalogue cuts but is defined as "everything at
   * `in_review`" — offering Status there can only empty the page, which is
   * the same lie `families` exists to prevent, one level down.
   *
   * An excluded cut that is set elsewhere is still *reported* below, never
   * silently dropped.
   */
  exclude?: FilterKey[]
  /** Drop the bar's own bottom margin so it can sit inside a host row —
   * the content screens fold it into a single control band rather than
   * giving it a stratum of its own. */
  inline?: boolean
  /** A single quiet row for a page header: a date dropdown and a Filters button
   * with a count. Active cuts are counted, not spelled out as chips. */
  compact?: boolean
}) {
  const filters = useFilters()
  const items = useContentItems()
  const [open, setOpen] = useState(false)

  useFilterUrlSync()

  /** Options come from the data, so the menu never offers a value that would
   * return an empty page. */
  const options = useMemo((): Record<FilterKey, { value: string; label: string }[]> => {
    const uniq = (xs: (string | undefined)[]) =>
      [...new Set(xs.filter((x): x is string => Boolean(x)))].sort()
    return {
      platform: PLATFORMS.map((v) => ({ value: v, label: valueLabel('platform', v) })),
      country: COUNTRIES.map((v) => ({ value: v, label: v })),
      entryPoint: ENTRY_POINTS.map((v) => ({ value: v, label: valueLabel('entryPoint', v) })),
      onboarding: [
        { value: 'completed', label: 'Completed' },
        { value: 'incomplete', label: 'Did not finish' },
      ],
      goal: GOAL_OPTIONS,
      cohort: COHORT_OPTIONS,
      usage: USAGE_OPTIONS,
      diet: uniq(
        items.flatMap((i) => (i.kind === 'restaurant' ? [] : (i.payload.filterTags ?? []))),
      ).map((v) => ({ value: v, label: v })),
      kind: uniq(items.map((i) => i.kind)).map((v) => ({ value: v, label: valueLabel('kind', v) })),
      status: uniq(items.map((i) => i.status)).map((v) => ({
        value: v,
        label: valueLabel('status', v),
      })),
      author: uniq(items.map((i) => i.author)).map((v) => ({ value: v, label: v })),
      category: uniq(items.map((i) => categoryFor(i))).map((v) => ({ value: v, label: v })),
    }
  }, [items])

  const visibleKeys: FilterKey[] = [
    ...(families.includes('audience') ? AUDIENCE_KEYS : []),
    ...(families.includes('catalogue') ? CATALOGUE_KEYS : []),
  ].filter((k) => !exclude.includes(k))
  const chips = activeFilterChips(filters, families).filter((c) => !exclude.includes(c.key))

  /** Cuts active but not applied here — either from a family this page does
   * not render, or explicitly excluded above. They change nothing on this
   * screen, and staying silent about them is the same lie the scope chips
   * were added to stop. */
  const otherFamilyCount =
    activeFilterChips(
      filters,
      (['audience', 'catalogue'] as FilterFamily[]).filter((f) => !families.includes(f)),
    ).length +
    activeFilterChips(filters, families).filter((c) => exclude.includes(c.key)).length

  const rangeChanged = showRange && !isDefaultRange(filters.range)
  const count = chips.length + (rangeChanged ? 1 : 0)

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {showRange && (
          <Select
            aria-label="Date range"
            value={choiceOf(filters.range)}
            onChange={(e) => {
              setRange(rangeFromChoice(e.target.value, filters.range))
              if (e.target.value === 'custom') setOpen(true)
            }}
            className="min-h-9 w-auto rounded-lg py-1 text-[13px] font-semibold"
          >
            {rangeChoices().map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        )}
        <Button
          variant="secondary"
          size="md"
          icon="filter"
          aria-haspopup="dialog"
          title={chips.map((c) => `${c.label}: ${c.value}`).join(', ') || 'Filter this page'}
          onClick={() => setOpen(true)}
        >
          Filters
          {count > 0 && <Badge variant="count">{count}</Badge>}
        </Button>
        {count > 0 && (
          <Button
            variant="ghost"
            size="md"
            icon="close"
            aria-label="Clear filters"
            title="Clear filters"
            onClick={() => {
              clearCuts(visibleKeys)
              if (showRange) setRange(DEFAULT_RANGE)
            }}
          />
        )}
        {open && <FilterModal keys={visibleKeys} showRange={showRange} options={options} onClose={() => setOpen(false)} />}
      </div>
    )
  }

  return (
    <div className={inline ? 'contents' : 'mb-4 flex flex-wrap items-center gap-2'}>
      <Button variant="secondary" size="sm" icon="filter" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Filters
        {count > 0 && <Badge variant="count">{count}</Badge>}
      </Button>

      {showRange && (
        <Select
          aria-label="Date range"
          value={choiceOf(filters.range)}
          onChange={(e) => {
            setRange(rangeFromChoice(e.target.value, filters.range))
            // Dates are typed in the dialog, so choosing a custom range opens it.
            if (e.target.value === 'custom') setOpen(true)
          }}
          className="min-h-9 w-auto rounded-lg py-1 text-[13px] font-semibold"
        >
          {rangeChoices().map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
      )}

      {chips.map((chip) => (
        <Chip
          key={chip.key}
          selected
          icon="close"
          onClick={() => clearFilter(chip.key)}
          title={`Clear ${chip.label.toLowerCase()} filter`}
        >
          <span className="font-normal opacity-80">{chip.label}</span>
          <span className="first-letter:uppercase">{chip.value}</span>
          <span className="sr-only">Remove filter</span>
        </Chip>
      ))}

      {count > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            clearCuts(visibleKeys)
            if (showRange) setRange(DEFAULT_RANGE)
          }}
        >
          Clear filters
        </Button>
      )}

      {open && (
        <FilterModal
          keys={visibleKeys}
          showRange={showRange}
          options={options}
          onClose={() => setOpen(false)}
        />
      )}

      {otherFamilyCount > 0 && (
        <span
          className="text-[11px] text-text-secondary"
          title="Filters set on another page that do not apply here"
        >
          {otherFamilyCount} filter{otherFamilyCount === 1 ? '' : 's'} set elsewhere, not applied
          here
        </span>
      )}
    </div>
  )
}

/**
 * One header block for every screen.
 *
 * Rebuilt 2026-09-08. Every page used to open with four stacked bands —
 * title, description, a row of filter controls, then a full-width dashed
 * sample-data banner — so on Content Performance the first data pixel sat
 * roughly 180px down a 800px viewport, behind four consecutive paragraphs
 * of explanatory text at almost the same size.
 *
 * Now the controls sit on the title's own row, where they belong: they act
 * on this page, so they read as part of its identity rather than as a
 * separate stratum.
 */
export function PageHeader({
  title,
  description,
  actions,
  controls,
}: {
  title: string
  description?: string
  /** Page-level actions — the things you *do* here (New recipe, Import). */
  actions?: ReactNode
  /** Range and filters — the things that change what you *see*. */
  controls?: ReactNode
}) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">
              {title}
            </h1>
          </div>
          {description && (
            /* Capped, because a description that runs the full width of a
             * 1280px page is a line nobody finishes reading. */
            <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-text-secondary">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {controls && <div className="mt-4 flex flex-wrap items-center gap-2">{controls}</div>}
    </header>
  )
}

/**
 * Marks a chart the time range deliberately does not govern.
 *
 * Some charts genuinely should ignore it — catalogue coverage is a property
 * of the catalogue, not of a fortnight. Saying so is the fix; the problem was
 * never that they were unfiltered, only that nothing admitted it.
 */
export function ScopeNote({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border-default px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
      {children}
    </span>
  )
}
