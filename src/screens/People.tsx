import { useMemo } from 'react'
import { population } from '@/data/population'
import { pageViews } from '@/data/pages'
import { staysIn, pageViewsFor } from '@/lib/metrics/pages'
import { depthSlices, journeysOf, lengthSlices, visitFunnel } from '@/lib/metrics/journeys'
import { largestVisitDrop, registeredThrough } from '@/lib/metrics/analyticsHighlights'
import { DemoAnalytics, VisitDropCard } from '@/components/chart/DashboardHighlights'
import { tracking } from '@/data/tracking'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import { activationFunnel } from '@/lib/metrics/users'
import { activeBreakdown } from '@/lib/metrics/traffic'
import { activeCityLocations, countryLocationSlices } from '@/lib/metrics/locations'
import {
  logMix,
  mealSources,
  trackingFor,
} from '@/lib/metrics/tracking'
import { Donut } from '@/components/chart/Donut'
import { AudienceMap } from '@/components/chart/AudienceMap'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, PageHeader, ScopeNote } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct, ORANGE_ANALYTICS_PALETTE } from '@/components/chart/primitives'
import { PageUse } from '@/screens/people/PageUse'
import { MetricExplorer } from '@/screens/people/MetricExplorer'
import type { Slice } from '@/lib/metrics/window'
import { Section, SectionLink, SectionNav } from '@/components/chart/Section'

/**
 * The single audience analytics page. It combines the useful parts of the
 * former People, App usage and Tracking pages so the reader can follow one
 * story: who arrived, whether they became active, and what they did.
 */
export function People() {
  const filters = useFilters()
  const range = filters.range
  const pop = useMemo(() => filterPopulation(population, filters), [filters])
  const track = useMemo(() => trackingFor(tracking, pop), [pop])

  const journeys = useMemo(() => journeysOf(staysIn(pop, pageViewsFor(pageViews, pop), range)), [pop, range])
  const drop = useMemo(() => largestVisitDrop(visitFunnel(pop, journeys)), [pop, journeys])
  const visitDepth = useMemo(()=>depthSlices(journeys),[journeys])
  const visitLength = useMemo(()=>lengthSlices(journeys),[journeys])
  const total = registeredThrough(pop, range)
  const activation = useMemo(() => activationFunnel(pop), [pop])
  const mix = useMemo(() => logMix(track, range), [track, range])
  const sources = useMemo(() => mealSources(track, range), [track, range])
  const audience = useMemo(() => activeBreakdown(pop, range), [pop, range])
  const countryLocations = useMemo(
    () => countryLocationSlices(audience.countries),
    [audience.countries],
  )
  const cityLocations = useMemo(() => activeCityLocations(pop, range), [pop, range])

  const saved = activation.at(-1)
  const mixTotal = mix.reduce((sum, item) => sum + item.value, 0)
  const sourceTotal = sources.reduce((sum, item) => sum + item.value, 0)
  const catalogueMeals = sources
    .filter((item) => item.label === 'A fast hack' || item.label === 'A ForkThis recipe')
    .reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="analytics-page min-w-0">
      <PageHeader
        title="People"
        description="Audience, visits and logging."
        actions={<FilterBar compact families={['audience']} />}
      />

      <div className="mb-5 grid items-stretch gap-4 sm:grid-cols-2">
        <StatTile label="Total users" value={fmtCount(total)} sub="Registered by period end" />
        <VisitDropCard drop={drop} />
      </div>
      <SectionNav
        items={[
          ['summary', 'Summary'],
          ['pages', 'Page usage'],
          ['visit-patterns', 'Visit patterns'],
          ['audience', 'Who they are'],
          ['behaviour', 'What they log'],
        ]}
      />

      <div data-people-summary-grid className="mb-6 grid min-w-0 grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <MetricExplorer pop={pop} range={range} />
        <PageUse pop={pop} track={track} range={range} />
      </div>

      <Section id="visit-patterns" title="Visit patterns" description="How much of the app people explore and how long they spend on its pages.">
        <div data-people-row="patterns" className="grid min-w-0 items-stretch gap-4 md:grid-cols-2">
          <ChartFrame title="Pages opened per visit" emphasis="lead" note="Recorded page visits; repeated page visits count again." table={{headers:['Pages','Visits','Share'],rows:visitDepth.map(row=>[row.label,row.value,journeys.length?fmtPct(row.value/journeys.length*100,1):'—'])}}><VisitDistribution rows={visitDepth} total={journeys.length} label="Visit depth" /></ChartFrame>
          <ChartFrame title="Time spent per visit" emphasis="lead" note="Sum of recorded page time within each visit." table={{headers:['Duration','Visits','Share'],rows:visitLength.map(row=>[row.label,row.value,journeys.length?fmtPct(row.value/journeys.length*100,1):'—'])}}><VisitDistribution rows={visitLength} total={journeys.length} label="Visit duration" /></ChartFrame>
        </div>
      </Section>

      <Section id="audience" title="Who they are">
        <div data-people-row="audience" className="mb-4 grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
          <ChartFrame title="Devices people use" note="Recorded device per active person.">
            <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={audience.devices} totalLabel="people" />
          </ChartFrame>
          <ChartFrame title="From signing up to saving something" actions={<ScopeNote>All time</ScopeNote>}>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-[24px] font-bold leading-none tabular-nums text-brand-navy">{saved ? fmtPct(saved.reachedPct, 1) : '—'}</span>
              <span className="text-xs text-text-secondary">{saved ? `${fmtCount(saved.reached)} of ${fmtCount(activation[0]?.reached ?? 0)} signups saved content` : 'No signup data'}</span>
            </div>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Activation stages">
              <table className="w-full text-[13px]">
                <thead className="border-b border-border-default text-[11px] font-medium text-text-secondary"><tr>
                  <th scope="col" className="py-2 pr-2 text-left">Stage</th><th scope="col" className="px-2 py-2 text-right">People</th><th scope="col" className="px-2 py-2 text-right">Of signups</th><th scope="col" className="py-2 pl-2 text-right">Drop-off</th>
                </tr></thead>
                <tbody>{activation.map((step) => <tr key={step.label} className="border-b border-border-divider last:border-b-0">
                  <th scope="row" className="py-2 pr-2 text-left text-xs font-medium text-brand-navy">{step.label}</th>
                  <td className="px-2 py-2 text-right text-xs font-semibold tabular-nums">{fmtCount(step.reached)}</td>
                  <td className="px-2 py-2 text-right text-xs font-semibold tabular-nums">{fmtPct(step.reachedPct, 1)}</td>
                  <td className="py-2 pl-2 text-right text-xs tabular-nums text-text-secondary">{step.dropOffPct === null ? '—' : fmtPct(step.dropOffPct, 1)}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-text-tertiary">Share of matching signup profiles; lifetime stages. Cohort and usage filters use the selected period.</p>
          </ChartFrame>
        </div>
        <ChartFrame title="Where people use the app" note="Active profiles; city locations are approximate.">
          {countryLocations.length ? <>
            <AudienceMap countries={countryLocations} cities={cityLocations} />
          </> : <p className="py-2 text-sm text-text-secondary">No people in this period.</p>}
        </ChartFrame>
      </Section>

      <Section id="behaviour" title="What they log" actions={<SectionLink to="/performance">See which content they use</SectionLink>}>
        <div data-people-row="logging" className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
          <ChartFrame
            title="What people log"
            takeaway={mixTotal > 0 ? `${mix[0].label}: ${fmtPct((mix[0].value / mixTotal) * 100, 0)} of entries` : undefined}
          >
            <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={mix} totalLabel="entries" />
          </ChartFrame>
          <ChartFrame
            title="Where logged meals come from"
            takeaway={sourceTotal > 0 ? `${fmtPct((catalogueMeals / sourceTotal) * 100, 0)} from ForkThis content` : undefined}
          >
            <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={sources} totalLabel="meals" />
          </ChartFrame>
        </div>
      </Section>
      <DemoAnalytics />
    </div>
  )
}


/** Both visit charts use the same true denominator. Rows show counts and share
 * rather than creating a separate arbitrary maximum for each panel. */
function VisitDistribution({rows,total,label}:{rows:Slice[];total:number;label:string}){
  if(!total)return <p className="py-8 text-sm text-text-secondary">No recorded visits match these dates.</p>
  const maximum = Math.max(1,...rows.map(row=>row.value))
  return <div className="space-y-3">
    <p className="text-[13px] text-text-secondary"><strong className="text-xl font-bold tabular-nums text-brand-navy">{fmtCount(total)}</strong> recorded visits</p>
    <ul aria-label={label} className="grid auto-cols-fr grid-flow-col items-end gap-2 sm:gap-3">{rows.map(row=>{
      const share=row.value/total*100
      return <li key={row.label} className="flex min-w-0 flex-col items-center text-center">
        <span title={`${fmtCount(row.value)} of ${fmtCount(total)} visits`} className="mb-1 text-[11px] font-semibold tabular-nums text-brand-navy">{fmtCount(row.value)}<span className="block font-normal text-text-secondary">{fmtPct(share,1)}</span></span>
        <span aria-hidden className="flex h-[80px] w-full items-end justify-center border-b border-border-divider"><span className="block w-4/5 max-w-[42px] rounded-t-md bg-accent" style={{height:`${row.value/maximum*100}%`}}/></span>
        <span className="mt-1 flex min-h-8 items-start justify-center break-words text-[11px] font-medium leading-tight text-text-primary">{row.label}</span>
      </li>})}</ul>
  </div>
}
