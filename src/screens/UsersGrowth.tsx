import { useMemo } from 'react'
import { population } from '@/data/population'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import {
  activeUsersIn,
  activationFunnel,
  byCountry,
  byGoal,
  dauSeries,
  newSignups,
  signupSeries,
  wau,
  mau,
} from '@/lib/metrics/users'
import { delta, preset, rangeLength } from '@/lib/metrics/window'
import { changeWords, people, trendSentence } from '@/lib/plain'
import { LineChart } from '@/components/chart/LineChart'
import { Donut } from '@/components/chart/Donut'
import { RankChart } from '@/components/chart/RankChart'
import { StepColumns, stepsFromFunnel } from '@/components/chart/StepColumns'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, PageHeader, ScopeNote } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct, shortDate } from '@/components/chart/primitives'

/**
 * §7.2 A-11 — People: who is arriving, who is coming back, and what they are
 * here for. Analytics only; account management lives in Settings, because a
 * reporting surface and a permissions surface are different jobs.
 *
 * Reworded 2026-10-30 for a reader who has never seen a dashboard: every panel
 * opens with the finding in one sentence, and the design rationale that used
 * to sit in on-screen notes lives in the comments here instead.
 */
export function UsersGrowth() {
  const filters = useFilters()
  const range = filters.range
  const days = rangeLength(range)
  /** One narrowing for the whole page — every metric below reads `pop`, so a
   * metric cannot forget to honour the active filter. */
  const pop = useMemo(() => filterPopulation(population, filters), [filters])

  const dau = useMemo(() => dauSeries(pop, range), [pop, range])
  const dauPrev = useMemo(() => dauSeries(pop, range, 1), [pop, range])
  const signups = useMemo(() => signupSeries(pop, range), [pop, range])
  const countries = useMemo(() => byCountry(pop), [pop])
  const goals = useMemo(() => byGoal(pop), [pop])
  const activation = useMemo(() => activationFunnel(pop), [pop])

  const activeNow = activeUsersIn(pop, range, 0)
  const signupsNow = newSignups(pop, range)
  const signupWords = changeWords(delta(signupsNow, newSignups(pop, range, 1)))
  const saved = activation.at(-1)

  return (
    <div>
      <PageHeader
        title="People"
        description="Who is joining the app and what they are here for."
        controls={<FilterBar families={['audience']} />}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile
          label="Using the app this week"
          value={fmtCount(wau(pop))}
          sub="People who used the app in the last 7 days"
          delta={delta(wau(pop), activeUsersIn(pop, preset(7), 1))}
          deltaLabel="vs previous 7 days"
        />
        <StatTile
          label="Using the app this month"
          value={fmtCount(mau(pop))}
          sub="People who used the app in the last 30 days"
          delta={delta(mau(pop), activeUsersIn(pop, preset(30), 1))}
          deltaLabel="vs previous 30 days"
        />
        <StatTile
          label="New people"
          value={fmtCount(signupsNow)}
          sub={`In the last ${days} days`}
          delta={delta(signupsNow, newSignups(pop, range, 1))}
          deltaLabel={`vs previous ${days} days`}
        />
      </div>

      <div className="mb-6">
        <ChartFrame
          title="People using the app each day"
          emphasis="lead"
          takeaway={trendSentence(
            'Active people',
            delta(activeNow, activeUsersIn(pop, range, 1)),
            days,
          )}
          table={{
            headers: ['Date', 'Active people', 'Period before'],
            rows: dau.map((d, i) => [shortDate(d.date), d.value, dauPrev[i]?.value ?? '—']),
          }}
        >
          <LineChart
            series={[
              { label: 'Active people', points: dau },
              { label: 'Period before', points: dauPrev, baseline: true },
            ]}
          />
        </ChartFrame>
      </div>

      <div className="mb-6">
        <ChartFrame
          title="New people each day"
          takeaway={`${people(signupsNow)} signed up in the last ${days} days${signupWords ? ` — ${signupWords === 'about the same' ? 'about the same as before' : `${signupWords} on the period before`}` : ''}.`}
          table={{
            headers: ['Date', 'Signups'],
            rows: signups.map((d) => [shortDate(d.date), d.value]),
          }}
        >
          <LineChart series={[{ label: 'Signups', points: signups }]} />
        </ChartFrame>
      </div>

      <div className="mb-6">
        {/* The steps nest: each is a subset of the one above, and only real
            drop-off is drawn. How long a first save takes is a delay, not a
            loss, so it sits beneath the steps rather than as a further one. */}
        <ChartFrame
          actions={<ScopeNote>All time</ScopeNote>}
          title="From signing up to saving something"
          takeaway={
            saved
              ? `${fmtPct(saved.reachedPct, 0)} of people who signed up went on to save a hack or recipe.`
              : undefined
          }
          note="A save means they found something they plan to order or cook."
          table={{
            headers: ['Step', 'People', 'Share of signups', 'Lost here'],
            rows: activation.map((s) => [
              s.label,
              s.reached,
              `${s.reachedPct.toFixed(1)}%`,
              s.dropOffPct === null ? '–' : `${s.dropOffPct.toFixed(1)}%`,
            ]),
          }}
        >
          <StepColumns steps={stepsFromFunnel(activation)} />
        </ChartFrame>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartFrame
          actions={<ScopeNote>All time</ScopeNote>}
          title="What people are here for"
          takeaway={goals[0] ? `Most people are here to ${goals.slice().sort((a, b) => b.value - a.value)[0].label.toLowerCase()}.` : undefined}
          note="The goal they picked when setting up."
          table={{ headers: ['Goal', 'People'], rows: goals.map((g) => [g.label, g.value]) }}
        >
          <Donut slices={goals} totalLabel="people" />
        </ChartFrame>

        <ChartFrame
          actions={<ScopeNote>All time</ScopeNote>}
          title="Where people are"
                    table={{ headers: ['Country', 'People'], rows: countries.map((c) => [c.label, c.value]) }}
        >
          <RankChart slices={countries} />
        </ChartFrame>

      </div>
    </div>
  )
}
