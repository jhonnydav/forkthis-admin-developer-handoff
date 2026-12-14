import { Input } from "@/components/ui/Field"
import { motion, useReducedMotion } from 'framer-motion'
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import type { Slice } from '@/lib/metrics/window'
import { fmtCount } from '@/components/chart/primitives'
import { Button } from '@/components/ui'
import { plural } from '@/lib/plain'
import { AppIcons } from '@/theme/icons'

export function MissingSearches({
  searches,
  onCreate,
  onExplore,
}: {
  searches: Slice[]
  onCreate: (query: string) => void
  onExplore: () => void
}) {
  const reducedMotion = useReducedMotion()
  const [query, setQuery] = useState('')
  const [selectedLabel, setSelectedLabel] = useState(searches[0]?.label ?? '')
  const total = searches.reduce((sum, search) => sum + search.value, 0)
  const max = Math.max(1, ...searches.map((search) => search.value))
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return needle
      ? searches.filter((search) => search.label.toLocaleLowerCase().includes(needle))
      : searches
  }, [query, searches])
  const selected = filtered.find((search) => search.label === selectedLabel) ?? filtered[0]
  const rank = selected ? searches.findIndex((search) => search.label === selected.label) + 1 : 0

  if (!searches.length) {
    return (
      <div className="rounded-xl bg-positive p-5 text-[13px] text-positive-ink">
        Every search found something in this period.
      </div>
    )
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[19px] font-bold tracking-[-0.025em] text-text-primary">
            {plural(searches.length, 'unanswered term')}
          </p>
          <p className="mt-1 text-[12px] text-text-secondary">
            {fmtCount(total)} empty {total === 1 ? 'search' : 'searches'} in this period. Select a term to map demand to a content action.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onExplore}>
          Explore missing searches
        </Button>
      </div>

      <div className="grid overflow-hidden rounded-xl border border-border-default md:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
        <div className="min-w-0 border-b border-border-default bg-surface-card md:border-b-0 md:border-r">
          <div className="border-b border-border-divider p-3">
            <label htmlFor="missing-search-filter" className="sr-only">Filter missing searches</label>
            <div className="relative">
              <HugeiconsIcon
                icon={AppIcons.search}
                size={15}
                strokeWidth={1.8}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
              />
              <Input unstyled
                id="missing-search-filter"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Filter search terms"
                className="h-9 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-[12px] text-text-primary outline-none placeholder:text-text-tertiary focus:border-focus focus:ring-2 focus:ring-focus/20"
              />
            </div>
          </div>

          {filtered.length ? (
            <ol className="max-h-[370px] overflow-y-auto p-2" aria-label="Missing searches ranked by frequency">
              {filtered.map((search) => {
                const searchRank = searches.findIndex((item) => item.label === search.label) + 1
                const share = total ? Math.round((search.value / total) * 100) : 0
                const isSelected = selected?.label === search.label
                return (
                  <li key={search.label}>
                    <Button variant="plain"
                      type="button"
                      onClick={() => setSelectedLabel(search.label)}
                      aria-pressed={isSelected}
                      className={clsx(
                        'grid w-full grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2.5 py-2.5 text-left outline-none transition-[background-color,transform] focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.99]',
                        isSelected ? 'bg-primary-soft' : 'hover:bg-background-warm',
                      )}
                    >
                      <span className="text-[10px] font-semibold tabular-nums text-text-tertiary">{searchRank}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12px] font-semibold text-text-primary">{search.label}</span>
                        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-background-warm" aria-hidden>
                          <span
                            className="block h-full rounded-full bg-selected transition-[width]"
                            style={{ width: `${Math.max(7, (search.value / max) * 100)}%` }}
                          />
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[12px] font-semibold tabular-nums text-text-primary">{fmtCount(search.value)}</span>
                        <span className="block text-[10px] tabular-nums text-text-tertiary">{share}%</span>
                      </span>
                    </Button>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="p-6 text-center">
              <p className="text-[13px] font-semibold text-text-primary">No matching search terms</p>
              <p className="mt-1 text-[11px] text-text-secondary">Try a shorter phrase or clear the filter.</p>
            </div>
          )}
        </div>

        <div className="min-w-0 bg-background-warm p-4 sm:p-5" aria-live="polite">
          {selected ? (
            <motion.div
              key={selected.label}
              initial={reducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
            >
                <p className="text-[11px] font-semibold text-text-secondary">Selected demand</p>
                <h4 className="mt-1 text-[18px] font-bold leading-snug tracking-[-0.025em] text-text-primary">
                  {selected.label}
                </h4>

                <dl className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-surface-card p-3">
                    <dt className="text-[10px] font-medium text-text-secondary">Empty searches</dt>
                    <dd className="mt-1 text-[20px] font-bold tabular-nums text-primary">{fmtCount(selected.value)}</dd>
                  </div>
                  <div className="rounded-lg bg-surface-card p-3">
                    <dt className="text-[10px] font-medium text-text-secondary">Priority</dt>
                    <dd className="mt-1 text-[20px] font-bold tabular-nums text-primary">#{rank}</dd>
                  </div>
                </dl>

                <div className="my-4 flex items-center gap-2 text-text-tertiary" aria-hidden>
                  <span className="h-px flex-1 bg-border-strong" />
                  <HugeiconsIcon icon={AppIcons.next} size={16} strokeWidth={1.8} />
                  <span className="h-px flex-1 bg-border-strong" />
                </div>

                <div className="rounded-xl bg-surface-card p-4">
                  <p className="text-[11px] font-semibold text-text-secondary">Recommended content action</p>
                  <p className="mt-1 text-[14px] font-bold text-text-primary">Create a targeted fast hack</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-text-secondary">
                    Start a draft with this exact search phrase, then add the restaurant and nutrition details.
                  </p>
                  <Button
                    className="mt-4 w-full"
                    onClick={() => onCreate(selected.label)}
                    aria-label={`Create a fast hack for ${selected.label}`}
                  >
                    Create fast hack
                  </Button>
                </div>
            </motion.div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
