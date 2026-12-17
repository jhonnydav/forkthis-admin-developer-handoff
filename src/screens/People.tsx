import { useMemo } from 'react'
import { population } from '@/data/population'
import { pageViews } from '@/data/pages'
import { staysIn, pageViewsFor } from '@/lib/metrics/pages'
import { journeysOf, visitFunnel } from '@/lib/metrics/journeys'
import { largestVisitDrop, registeredThrough } from '@/lib/metrics/analyticsHighlights'
import { DemoAnalytics, VisitDropCard } from '@/components/chart/DashboardHighlights'
import { tracking } from '@/data/tracking'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import { activeUsersIn, activationFunnel, dauSeries } from '@/lib/metrics/users'
import { activeBreakdown } from '@/lib/metrics/traffic'
import { activeCityLocations, countryLocationSlices } from '@/lib/metrics/locations'
import {
  logMix,
  mealSources,
  trackingFor,
} from '@/lib/metrics/tracking'
import { delta, rangeLength } from '@/lib/metrics/window'
import { trendSentence } from '@/lib/plain'
import { LineChart } from '@/components/chart/LineChart'
import { Donut } from '@/components/chart/Donut'
import { AudienceMap } from '@/components/chart/AudienceMap'
import { RingGrid } from '@/components/chart/RingGrid'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, PageHeader, ScopeNote } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct, shortDate } from '@/components/chart/primitives'
import { PageUse } from '@/screens/people/PageUse'
import { MetricExplorer } from '@/screens/people/MetricExplorer'
import { Section, SectionLink, SectionNav } from '@/components/chart/Section'

/**
 * The single audience analytics page. It combines the useful parts of the
 * former People, App usage and Tracking pages so the reader can follow one
 * story: who arrived, whether they became active, and what they did.
 */
export function People() {
  const filters = useFilters()
  const range = filters.range
  const days = rangeLength(range)
  const pop = useMemo(() => filterPopulation(population, filters), [filters])
  const track = useMemo(() => trackingFor(tracking, pop), [pop])

  const drop = useMemo(() => largestVisitDrop(visitFunnel(pop, journeysOf(staysIn(pop, pageViewsFor(pageViews, pop), range)))), [pop, range])
  const total = registeredThrough(pop, range)
  const dailyActive = useMemo(() => dauSeries(pop, range), [pop, range])
  const dailyActivePrev = useMemo(() => dauSeries(pop, range, 1), [pop, range])
  const activation = useMemo(() => activationFunnel(pop), [pop])
  const mix = useMemo(() => logMix(track, range), [track, range])
  const sources = useMemo(() => mealSources(track, range), [track, range])
  const audience = useMemo(() => activeBreakdown(pop, range), [pop, range])
  const countryLocations = useMemo(
    () => countryLocationSlices(audience.countries),
    [audience.countries],
  )
  const cityLocations = useMemo(() => activeCityLocations(pop, range), [pop, range])

  const activeNow = activeUsersIn(pop, range, 0)
  const activeBefore = activeUsersIn(pop, range, 1)
  const saved = activation.at(-1)
  const mixTotal = mix.reduce((sum, item) => sum + item.value, 0)
  const sourceTotal = sources.reduce((sum, item) => sum + item.value, 0)
  const catalogueMeals = sources
    .filter((item) => item.label === 'A fast hack' || item.label === 'A ForkThis recipe')
    .reduce((sum, item) => sum + item.value, 0)

  return (
    <div>
      <PageHeader
        title="People"
        description="Audience, page usage and logging."
        controls={<FilterBar families={['audience']} />}
      />

      <div className="mb-3"><DemoAnalytics /></div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatTile label="Total users" value={fmtCount(total)} sub="Registered through the end of this period" />
        <StatTile label="Active people" value={fmtCount(activeNow)} sub="Unique people who visited in this period" />
        <VisitDropCard drop={drop} />
      </div>
      <SectionNav
        items={[
          ['summary', 'Summary'],
          ['pages', 'Page usage'],
          ['audience', 'Who they are'],
          ['behaviour', 'What they log'],
        ]}
      />

      <MetricExplorer pop={pop} range={range} />

      <div id="pages" className="scroll-mt-32">
        <PageUse pop={pop} track={track} range={range} />
      </div>

      <Section id="audience" title="Who they are" >


        <div className="mb-4">
          <ChartFrame title="Where people use the app" note="Country totals come from active profiles. City locations are approximate.">
            <AudienceMap countries={countryLocations} cities={cityLocations} />
          </ChartFrame>
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ChartFrame title="Devices people use" note="The device recorded for each active person.">
            <Donut slices={audience.devices} totalLabel="people" />
          </ChartFrame>
          <ChartFrame
            title="From signing up to saving something"
            actions={<ScopeNote>All time</ScopeNote>}
            takeaway={saved ? `${fmtPct(saved.reachedPct, 0)} of people who signed up went on to save a hack or recipe.` : undefined}
            note="A save means they found something they plan to order or cook."
            table={{
              headers: ['Step', 'People', 'Share of signups', 'Lost here'],
              rows: activation.map((step) => [step.label, step.reached, `${step.reachedPct.toFixed(1)}%`, step.dropOffPct === null ? '–' : `${step.dropOffPct.toFixed(1)}%`]),
            }}
          >
            <RingGrid items={activation.map((step) => ({ label: step.label, value: step.reachedPct, note: step.dropOffPct === null ? undefined : `${step.dropOffPct.toFixed(0)}% lost here` }))} />
          </ChartFrame>
        </div>

        <ChartFrame
          title="People using the app each day"
          emphasis="lead"
          takeaway={trendSentence('Active people', delta(activeNow, activeBefore), days)}
          table={{
            headers: ['Date', 'Active people', 'Period before'],
            rows: dailyActive.map((point, index) => [shortDate(point.date), point.value, dailyActivePrev[index]?.value ?? '—']),
          }}
        >
          <LineChart
            height={290}
            series={[
              { label: 'Active people', points: dailyActive },
              { label: 'Period before', points: dailyActivePrev, baseline: true },
            ]}
          />
        </ChartFrame>
      </Section>

      <Section id="behaviour" title="What they log" actions={<SectionLink to="/performance">See which content they use</SectionLink>}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartFrame
            title="What people log"
            takeaway={mixTotal > 0 ? `${mix[0].label} are the most logged — ${fmtPct((mix[0].value / mixTotal) * 100, 0)} of all entries.` : undefined}
          >
            <Donut slices={mix} totalLabel="entries" />
          </ChartFrame>
          <ChartFrame
            title="Where logged meals come from"
            takeaway={sourceTotal > 0 ? `${fmtPct((catalogueMeals / sourceTotal) * 100, 0)} of logged meals start from a fast hack or a ForkThis recipe.` : undefined}
          >
            <Donut slices={sources} totalLabel="meals" />
          </ChartFrame>
        </div>
      </Section>
    </div>
  )
}

