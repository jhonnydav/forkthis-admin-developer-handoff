import { useMemo } from 'react'
import { pageViews } from '@/data/pages'
import type { Population } from '@/models/population'
import type { Tracking } from '@/models/tracking'
import { areaAudience, areaSeries, pageSummary, pageViewsFor, reachBy, reachOf, staysIn, timeSlices, viewToLog, type ReachRow } from '@/lib/metrics/pages'
import { rangeLength, type Range } from '@/lib/metrics/window'
import { Donut } from '@/components/chart/Donut'
import { LineChart } from '@/components/chart/LineChart'
import { RingGrid, type RingItem } from '@/components/chart/RingGrid'
import { StatTile } from '@/components/chart/StatTile'
import { ChartFrame, fmtCount, fmtDuration, fmtPct, shortDate } from '@/components/chart/primitives'

const pct = (n: number, total: number): string => (total === 0 ? '–' : fmtPct((n / total) * 100, 0))

/** One ring per group and page: the share of the group who opened it. */
function reachRings(rows: ReachRow[]): RingItem[] {
  return rows.flatMap((row) => [
    { label: `${row.label} · HackThis`, value: row.hackPct },
    { label: `${row.label} · CookThis`, value: row.cookPct },
  ])
}

/**
 * How people use the two main pages — HackThis (fast hacks) and CookThis
 * (recipes) — and everything around them: who uses which, where the time goes,
 * and whether looking turns into logging. Sample data until the app sends a
 * `page_view` event (see `models/pages.ts`).
 */
export function PageUse({ pop, track, range }: { pop: Population; track: Tracking; range: Range }) {
  const days = rangeLength(range)
  const views = useMemo(() => pageViewsFor(pageViews, pop), [pop])
  const stays = useMemo(() => staysIn(pop, views, range), [pop, views, range])
  const rows = useMemo(() => pageSummary(stays), [stays])
  const reach = useMemo(() => reachOf(stays), [stays])
  const audience = useMemo(() => areaAudience(reach), [reach])
  const time = useMemo(() => timeSlices(stays), [stays])
  const pageSlices = useMemo(() => {
    const top = rows.slice(0, 6).map((row) => ({ label: row.label, value: row.stays }))
    const rest = rows.slice(6).reduce((n, row) => n + row.stays, 0)
    return rest > 0 ? [...top, { label: 'Other pages', value: rest }] : top
  }, [rows])
  const goals = useMemo(() => reachBy(pop, reach, 'goal'), [pop, reach])
  const platforms = useMemo(() => reachBy(pop, reach, 'platform'), [pop, reach])
  const conversion = useMemo(() => viewToLog(reach, track, pop, range), [reach, track, pop, range])
  const series = useMemo(() => areaSeries(stays, range), [stays, range])

  const hack = rows.find(row => row.page === 'hackthis')
  const cook = rows.find(row => row.page === 'cookthis')
  const longest = [...rows].sort((a, b) => b.medianSeconds - a.medianSeconds)[0]
  const topTime = time[0]
  const timeTotal = time.reduce((sum, slice) => sum + slice.value, 0)
  const active = reach.active.size
  const bothCount = audience.find(slice => slice.label === 'Both')?.value ?? 0

  if (stays.length === 0) return <section aria-labelledby="page-use-title" className="mb-6">
    <h2 id="page-use-title" className="mb-1 text-lg font-bold text-brand-navy">How people use HackThis and CookThis</h2>
    <p className="text-sm text-text-secondary">No visits in this range for the people you have selected.</p>
  </section>

  return <section aria-labelledby="page-use-title" className="mb-6">
    <div className="mb-4">
      <h2 id="page-use-title" className="text-lg font-bold text-brand-navy">How people use HackThis and CookThis</h2>
      <p className="mt-1 text-sm text-text-secondary">Which main page people open, how long they stay and whether it leads to logging.</p>
    </div>

    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      <StatTile label={`Opened HackThis, last ${days} days`} value={fmtCount(reach.hack.size)} sub={`${pct(reach.hack.size, active)} of active people`} />
      <StatTile label={`Opened CookThis, last ${days} days`} value={fmtCount(reach.cook.size)} sub={`${pct(reach.cook.size, active)} of active people`} />
      <StatTile label="Used both" value={fmtCount(bothCount)} sub={`${pct(bothCount, active)} of active people`} />
      <StatTile label="Longest stay on a page" value={longest ? fmtDuration(longest.medianSeconds) : '–'} sub={longest ? `Typical stay on ${longest.label}` : undefined} />
    </div>

    <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartFrame title="Who uses which" takeaway={hack && cook ? `${hack.label.split(' ')[0]} reaches ${fmtCount(hack.people)} people and ${cook.label.split(' ')[0]} reaches ${fmtCount(cook.people)}; ${fmtCount(bothCount)} use both.` : undefined} note="Active people in this range, by the main pages they opened.">
        <Donut slices={audience} totalLabel="people" />
      </ChartFrame>
      <ChartFrame title="Where the time goes" takeaway={topTime && timeTotal > 0 ? `${topTime.label} takes the most time: ${fmtPct((topTime.value / timeTotal) * 100, 0)} of all time in the app.` : undefined} note="Share of the time people spend in the app, by page.">
        <Donut slices={time.map(slice => ({ ...slice, value: Math.round(slice.value / 60) }))} totalLabel="minutes" />
      </ChartFrame>
    </div>

    <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartFrame
        title="Page visits each day"
        takeaway={hack && cook ? `${hack.stays > cook.stays ? 'HackThis' : 'CookThis'} is opened more often: ${fmtCount(Math.max(hack.stays, cook.stays))} stays against ${fmtCount(Math.min(hack.stays, cook.stays))}.` : undefined}
        table={{ headers: ['Date', 'HackThis', 'CookThis'], rows: series.hack.map((point, i) => [shortDate(point.date), point.value, series.cook[i]?.value ?? 0]) }}
      >
        <LineChart height={260} series={[{ label: 'HackThis', points: series.hack }, { label: 'CookThis', points: series.cook }]} />
      </ChartFrame>
      <ChartFrame
        title="Most visited pages"
        note="Each stay on a page counts once. One visit to the app includes several stays."
        table={{ headers: ['Page', 'Stays', 'People', 'Typical stay', 'Share of time'], rows: rows.map(row => [row.label, row.stays, row.people, fmtDuration(row.medianSeconds), fmtPct(row.timeShare, 0)]) }}
      >
        <Donut slices={pageSlices} totalLabel="stays" />
      </ChartFrame>
    </div>

    <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartFrame title="Does looking lead to logging?" takeaway={conversion.every(row => row.pct !== null) ? `${fmtPct(conversion[0].pct ?? 0, 0)} of HackThis visitors logged a fast hack; ${fmtPct(conversion[1].pct ?? 0, 0)} of CookThis visitors logged a recipe.` : undefined}
        note="Of the people who opened each page, the share who then logged a meal from it in this range."
        table={{ headers: ['Group', 'Opened the page', 'Logged a meal from it', 'Share'], rows: conversion.map(row => [row.label, row.viewers, row.loggers, row.pct === null ? '–' : fmtPct(row.pct, 0)]) }}>
        <RingGrid items={conversion.filter(row => row.pct !== null).map(row => ({ label: row.label, value: row.pct ?? 0 }))} />
      </ChartFrame>
      <ChartFrame title="Who uses each page" note="Share of each group who opened HackThis and CookThis. Groups under five people are hidden.">
        <div className="grid gap-6 sm:grid-cols-2">
          <div><h3 className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-text-tertiary">By goal</h3>{goals.length === 0 ? <p className="text-sm text-text-secondary">Not enough people in this range to compare.</p> : <RingGrid items={reachRings(goals)} />}</div>
          <div><h3 className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-text-tertiary">By device</h3>{platforms.length === 0 ? <p className="text-sm text-text-secondary">Not enough people in this range to compare.</p> : <RingGrid items={reachRings(platforms)} />}</div>
        </div>
      </ChartFrame>
    </div>
  </section>
}
