import { useMemo } from 'react'
import { population } from '@/data/population'
import { tracking } from '@/data/tracking'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import {
  customRecipeSummary,
  logCount,
  logMix,
  logSeries,
  loggers,
  mealSources,
  trackingFor,
  trackingRate,
} from '@/lib/metrics/tracking'
import { delta, rangeLength, topWithOther } from '@/lib/metrics/window'
import { changeWords, plural } from '@/lib/plain'
import { LineChart } from '@/components/chart/LineChart'
import { Donut } from '@/components/chart/Donut'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, PageHeader } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct, shortDate } from '@/components/chart/primitives'

/**
 * Tracking — the part of the web app people come back for.
 *
 * The web app's "Track This!" area lets people log meals, water, weight,
 * activity and medication, and write their own recipes. None of that existed
 * when the console was first built, so none of it was measured; this page is
 * where it is. Same sample-data rules as the rest of the console.
 */
export function Tracking() {
  const filters = useFilters()
  const range = filters.range
  const days = rangeLength(range)
  const pop = useMemo(() => filterPopulation(population, filters), [filters])
  const track = useMemo(() => trackingFor(tracking, pop), [pop])

  const rate = useMemo(() => trackingRate(pop, track, range), [pop, track, range])
  const ratePrev = useMemo(() => trackingRate(pop, track, range, 1), [pop, track, range])
  const who = useMemo(() => loggers(track, range).size, [track, range])
  const whoPrev = useMemo(() => loggers(track, range, 1).size, [track, range])
  const entries = useMemo(() => logCount(track, range), [track, range])
  const entriesPrev = useMemo(() => logCount(track, range, 1), [track, range])
  const series = useMemo(() => logSeries(track, range), [track, range])
  const seriesPrev = useMemo(() => logSeries(track, range, 1), [track, range])
  const mix = useMemo(() => logMix(track, range), [track, range])
  const sources = useMemo(() => mealSources(track, range), [track, range])
  const recipes = useMemo(() => customRecipeSummary(track, range), [track, range])

  const mixTotal = mix.reduce((s, m) => s + m.value, 0)
  const sourceTotal = sources.reduce((s, m) => s + m.value, 0)
  const fromCatalogue = sources
    .filter((s) => s.label === 'A fast hack' || s.label === 'A ForkThis recipe')
    .reduce((s, m) => s + m.value, 0)

  const entriesChange = changeWords(delta(entries, entriesPrev))

  return (
    <div>
      <PageHeader
        title="Tracking"
        description="Whether people use the app to log what they eat, drink and do — and the recipes they write themselves."
        controls={<FilterBar families={['audience']} />}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile
          label="Active people who log"
          value={rate === null ? '—' : fmtPct(rate)}
          sub="Of those who used the app"
          delta={rate === null || ratePrev === null ? null : delta(rate, ratePrev)}
          deltaLabel={`vs previous ${days} days`}
        />
        <StatTile
          label="People who logged"
          value={fmtCount(who)}
          sub={`In the last ${days} days`}
          delta={delta(who, whoPrev)}
          deltaLabel={`vs previous ${days} days`}
        />
        <StatTile
          label="Recipes people wrote"
          value={fmtCount(recipes.written)}
          sub={`Plus ${recipes.copies} adjusted copies of ForkThis recipes`}
        />
      </div>

      <div className="mb-6">
        <ChartFrame
          title="Entries logged each day"
          emphasis="lead"
          takeaway={
            entries === 0
              ? 'Nothing was logged in this period.'
              : `${plural(entries, 'entry', 'entries')} logged in the last ${days} days${entriesChange && entriesChange !== 'about the same' ? ` — ${entriesChange} on the period before` : entriesChange ? ' — about the same as the period before' : ''}.`
          }
          table={{
            headers: ['Date', 'Entries', 'Period before'],
            rows: series.map((d, i) => [shortDate(d.date), d.value, seriesPrev[i]?.value ?? '—']),
          }}
        >
          <LineChart
            series={[
              { label: 'Entries logged', points: series },
              { label: 'Period before', points: seriesPrev, baseline: true },
            ]}
          />
        </ChartFrame>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartFrame
          title="What people log"
          takeaway={
            mixTotal === 0
              ? undefined
              : `${mix[0].label} are the most logged — ${fmtPct((mix[0].value / mixTotal) * 100, 0)} of all entries.`
          }
          table={{ headers: ['Type', 'Entries'], rows: mix.map((m) => [m.label, m.value]) }}
        >
          <Donut slices={topWithOther(mix, 4)} totalLabel="entries" />
        </ChartFrame>
        <ChartFrame
          title="Where logged meals come from"
          takeaway={
            sourceTotal === 0
              ? undefined
              : `${fmtPct((fromCatalogue / sourceTotal) * 100, 0)} of logged meals start from a fast hack or a ForkThis recipe.`
          }
          table={{ headers: ['Source', 'Meals'], rows: sources.map((s) => [s.label, s.value]) }}
        >
          <Donut slices={sources} totalLabel="meals" />
        </ChartFrame>

      </div>
    </div>
  )
}
