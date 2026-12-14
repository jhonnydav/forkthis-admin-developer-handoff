import { useMemo, useState } from 'react'
import clsx from 'clsx'
import type { Population } from '@/models/population'
import { activeUsersIn, dauSeries, newSignups, signupSeries } from '@/lib/metrics/users'
import { sessionCount, sessionSeries } from '@/lib/metrics/engagement'
import { delta, rangeLength, type Range, type TimePoint } from '@/lib/metrics/window'
import { LineChart } from '@/components/chart/LineChart'
import { DeltaChip } from '@/components/chart/StatTile'
import { Button } from '@/components/ui'
import { ChartFrame, fmtCount, shortDate } from '@/components/chart/primitives'
import { trendSentence } from '@/lib/plain'

type Key = 'active' | 'new' | 'visits'

type Scorecard = {
  key: Key
  label: string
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
        now: activeUsersIn(pop, range, 0),
        before: activeUsersIn(pop, range, 1),
        points: dauSeries(pop, range),
        previous: dauSeries(pop, range, 1),
      },
      {
        key: 'new',
        label: 'New people',
        now: newSignups(pop, range),
        before: newSignups(pop, range, 1),
        points: signupSeries(pop, range),
        previous: null,
      },
      {
        key: 'visits',
        label: 'Visits',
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
    <div id="summary" className="mb-10 scroll-mt-32 overflow-hidden rounded-2xl border border-border-default bg-surface-card">
      <div role="tablist" aria-label="Measure" className="grid grid-cols-1 divide-y divide-border-divider border-b border-border-divider sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {cards.map((c) => {
          const on = c.key === selected
          return (
            <Button
              key={c.key}
              variant="plain"
              role="tab"
              aria-selected={on}
              onClick={() => setSelected(c.key)}
              className={clsx(
                'relative flex flex-col items-start gap-1 px-5 py-4 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus',
                on ? 'bg-primary-soft' : 'hover:bg-background-warm',
              )}
            >
              <span className={clsx('text-[12px] font-semibold', on ? 'text-primary' : 'text-text-secondary')}>{c.label}</span>
              <span className="text-[28px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-text-primary">{fmtCount(c.now)}</span>
              {c.before !== null && delta(c.now, c.before) !== null && (
                <span className="text-[12px]">
                  <DeltaChip delta={delta(c.now, c.before) as number} label={`vs previous ${days} days`} />
                </span>
              )}
              {on && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-primary" />}
            </Button>
          )
        })}
      </div>
      <div role="tabpanel" aria-label={current.label} className="p-4 sm:p-5">
        <ChartFrame
          title={`${current.label}, last ${days} days`}
          emphasis="lead"
          takeaway={current.before === null ? undefined : trendSentence(current.label, delta(current.now, current.before), days)}
          table={{
            headers: ['Date', current.label, ...(current.previous ? ['Period before'] : [])],
            rows: current.points.map((p, i) => [shortDate(p.date), p.value, ...(current.previous ? [current.previous[i]?.value ?? '—'] : [])]),
          }}
        >
          <LineChart
            height={280}
            series={[
              { label: current.label, points: current.points },
              ...(current.previous ? [{ label: 'Period before', points: current.previous, baseline: true }] : []),
            ]}
          />
        </ChartFrame>
      </div>
    </div>
  )
}
