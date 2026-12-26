import { useMemo, useState } from 'react'
import clsx from 'clsx'
import type { Population } from '@/models/population'
import { activeUsersIn, dauSeries, newSignups, signupSeries } from '@/lib/metrics/users'
import { sessionCount, sessionSeries } from '@/lib/metrics/engagement'
import { delta, rangeLength, type Range, type TimePoint } from '@/lib/metrics/window'
import { LineChart } from '@/components/chart/LineChart'
import { DeltaChip } from '@/components/chart/StatTile'
import { Button } from '@/components/ui'
import { ChartFrame, fmtCount, shortDate, ORANGE_ANALYTICS_PALETTE } from '@/components/chart/primitives'

type Key = 'active' | 'new' | 'visits'

type Scorecard = {
  key: Key
  label: string
  dailyLabel: string
  description: string
  now: number
  before: number | null
  points: TimePoint[]
  previous: TimePoint[] | null
}

/**
 * The summary as one connected view: three scorecards that each pick what the
 * large chart below plots, with the period before drawn dashed behind it.
 * This is the layout analytics tools put first, so the reader meets a shape
 * they already know before any of the detail.
 */
export function MetricExplorer({ pop, range }: { pop: Population; range: Range }) {
  const days = rangeLength(range)
  const [selected, setSelected] = useState<Key>('active')

  const cards = useMemo<Scorecard[]>(
    () => [
      {
        key: 'active',
        label: 'Active people',
        dailyLabel: 'Daily active people',
        description: 'Unique people in the selected period',
        now: activeUsersIn(pop, range, 0),
        before: activeUsersIn(pop, range, 1),
        points: dauSeries(pop, range),
        previous: dauSeries(pop, range, 1),
      },
      {
        key: 'new',
        label: 'New people',
        dailyLabel: 'Daily signups',
        description: 'New signups in the selected period',
        now: newSignups(pop, range),
        before: newSignups(pop, range, 1),
        points: signupSeries(pop, range),
        previous: null,
      },
      {
        key: 'visits',
        label: 'Visits',
        dailyLabel: 'Daily visits',
        description: 'Total visits in the selected period',
        now: sessionCount(pop, range),
        before: sessionCount(pop, range, 1),
        points: sessionSeries(pop, range),
        previous: sessionSeries(pop, range, 1),
      },
    ],
    [pop, range],
  )
  const current = cards.find((c) => c.key === selected) ?? cards[0]

  return (
    <section id="summary" aria-labelledby="activity-trend-heading" className="flex h-full min-w-0 scroll-mt-32 flex-col">
      <h2 id="activity-trend-heading" className="mb-3 text-lg font-bold text-brand-navy">Activity trends</h2>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border-default bg-surface-card">
      <div role="tablist" aria-label="Measure" className="grid grid-cols-3 divide-x divide-border-divider border-b border-border-divider">
        {cards.map((c) => {
          const on = c.key === selected
          return (
            <Button
              key={c.key}
              variant="plain"
              role="tab"
              id={`people-tab-${c.key}`}
              aria-selected={on}
              aria-controls="people-trend-panel"
              title={`${c.description}: ${fmtCount(c.now)}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setSelected(c.key)}
              onKeyDown={event => {
                const next = event.key === 'ArrowRight' ? (cards.indexOf(c) + 1) % cards.length : event.key === 'ArrowLeft' ? (cards.indexOf(c) + cards.length - 1) % cards.length : event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : null
                if (next === null) return
                event.preventDefault()
                setSelected(cards[next].key)
                document.getElementById(`people-tab-${cards[next].key}`)?.focus()
              }}
              className={clsx(
                'relative flex min-w-0 flex-col items-start gap-1 px-2.5 py-2 text-left sm:px-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus',
                on ? 'bg-primary-soft' : 'hover:bg-background-warm',
              )}
            >
              <span className={clsx('text-[11px] leading-tight sm:text-[12px] font-semibold', on ? 'text-primary' : 'text-text-secondary')}>{c.label}</span>
              <span className="text-[20px] sm:text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-text-primary">{fmtCount(c.now)}</span>
              {c.before !== null && delta(c.now, c.before) !== null && (
                <span className="text-[11px]" title={`Compared with previous ${days} days`}>
                  <DeltaChip delta={delta(c.now, c.before) as number} label="vs prior" />
                </span>
              )}
              {on && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />}
            </Button>
          )
        })}
      </div>
      <div role="tabpanel" id="people-trend-panel" aria-labelledby={`people-tab-${current.key}`} className="min-w-0 flex-1 p-2 sm:p-3 [&>section]:h-full">
        <ChartFrame
          title={current.dailyLabel}
          note={`${current.description}; scorecard change vs previous ${days} days.`}
          table={{
            headers: ['Date', current.dailyLabel, ...(current.previous ? ['Period before'] : [])],
            rows: current.points.map((p, i) => [shortDate(p.date), p.value, ...(current.previous ? [current.previous[i]?.value ?? '—'] : [])]),
          }}
        >
          <LineChart palette={ORANGE_ANALYTICS_PALETTE}
            height={200}
            series={[
              { label: current.label, points: current.points },
              ...(current.previous ? [{ label: 'Period before', points: current.previous, baseline: true }] : []),
            ]}
          />
        </ChartFrame>
      </div>
      </div>
    </section>
  )
}
