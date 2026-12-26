import { useMemo } from 'react'
import { pageViews } from '@/data/pages'
import type { Population } from '@/models/population'
import type { Tracking } from '@/models/tracking'
import { pageSummary, pageViewsFor, reachOf, staysIn, viewToLog } from '@/lib/metrics/pages'
import type { Range } from '@/lib/metrics/window'
import { ChartFrame, fmtCount, fmtDuration, fmtPct } from '@/components/chart/primitives'
import { columnPlotBounds } from '@/components/chart/columnSpacing'
import { Panel } from '@/components/ui'

/** Page views are joined to the same audience and date range as the rest of People. */
export function PageUse({ pop, track, range }: { pop: Population; track: Tracking; range: Range }) {
  const stays = useMemo(() => staysIn(pop, pageViewsFor(pageViews, pop), range), [pop, range])
  const reach = useMemo(() => reachOf(stays), [stays])
  const byPeople = useMemo(() => pageSummary(stays)
    .sort((a, b) => b.people - a.people || a.label.localeCompare(b.label)), [stays])
  const conversion = useMemo(() => viewToLog(reach, track, pop, range), [reach, track, pop, range])
  const active = reach.active.size

  return <><section id="pages" aria-labelledby="page-use-title" className="flex h-full min-w-0 scroll-mt-32 flex-col">
    <h2 id="page-use-title" className="mb-3 text-lg font-bold text-brand-navy">Page usage</h2>
    <div className="min-w-0 flex-1 [&>section]:h-full"><ChartFrame
      title="Who uses each page"
      note={active > 0 ? 'Each person counts once per page; people may appear on multiple pages.' : undefined}
    >
      {active === 0
        ? <p className="py-3 text-sm text-text-secondary">No page visits for this audience in the selected date range.</p>
        : <>
            <p className="mb-1.5 text-xs text-text-secondary">
              Share of <strong className="font-semibold text-brand-navy">{fmtCount(active)} active people</strong> with recorded page visits.
            </p>
            <div role="region" aria-label="Page reach chart" tabIndex={0}
              className="overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <div data-compact-column-plot className="relative mx-auto w-full pl-10 [--reach-plot-height:112px] sm:pr-2 sm:[--reach-plot-height:144px]" style={columnPlotBounds(byPeople.length, 56, 74, 40)}>
                <div data-reach-axis aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-9 h-[var(--reach-plot-height)]">
                  {[100, 75, 50, 25, 0].map(mark => <div key={mark}
                    className="absolute left-0 right-1 flex -translate-y-1/2 items-center gap-2"
                    style={{ top: `${100 - mark}%` }}>
                    <span className="w-8 shrink-0 text-right text-[10px] font-medium tabular-nums text-text-tertiary">{mark}%</span>
                    <span className={mark === 0 ? 'h-px flex-1 bg-border-strong' : 'h-px flex-1 bg-border-divider'} />
                  </div>)}
                </div>
                <ul aria-label="Unique people by page" className="relative m-0 grid list-none gap-1 p-0 sm:gap-1.5" style={{ gridTemplateColumns: `repeat(${byPeople.length}, minmax(0, 1fr))` }}>
                  {byPeople.map(row => {
                    const share = row.people / active * 100
                    return <li key={row.page} className="grid min-w-0 grid-rows-[2.25rem_auto_auto] justify-items-center text-center">
                      <span className="self-start text-[11px] font-semibold leading-tight tabular-nums text-brand-navy sm:text-xs">
                        {fmtCount(row.people)} <span className="sr-only">people</span> <span className="block font-normal text-text-secondary">({fmtPct(share, 1)})</span>
                      </span>
                      <div data-reach-bar-area aria-hidden="true" className="relative h-[var(--reach-plot-height)] w-full">
                        <div data-chart-column className="absolute bottom-0 left-1/2 w-[84%] -translate-x-1/2 rounded-t-md bg-accent" style={{ height: `${share}%` }} />
                      </div>
                      <span title={row.label} className="min-w-0 max-w-full whitespace-nowrap pb-1 pt-2 text-[11px] font-medium leading-snug text-brand-navy sm:text-xs">{row.label.includes(' (') ? <><span aria-hidden="true">{row.label.split(' (')[0]}</span><span className="sr-only">{row.label}</span></> : row.label}</span>
                    </li>
                  })}
                </ul>
              </div>
            </div>
            <p className="mt-2 text-xs text-text-tertiary sm:hidden">Swipe to see all pages.</p>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border-divider pt-3" aria-label="Page reach highlights">
              {[{label:'Highest reach',row:byPeople[0]},{label:'Lowest reach',row:byPeople.at(-1)}].map(({label,row})=>row&&<div key={label} className="min-w-0"><p className="text-[11px] text-text-secondary">{label}</p><p className="mt-0.5 min-w-0 break-words text-sm font-semibold text-brand-navy">{row.label.split(' (')[0]} · {fmtPct(row.people/active*100,1)}</p><p className="text-[11px] text-text-secondary">{fmtCount(row.people)} of {fmtCount(active)} people</p></div>)}
            </div>
          </>}
    </ChartFrame></div>
    </section>
    {active > 0 && <Panel as="section" aria-labelledby="visit-detail-heading" padding="md" className="min-w-0 lg:col-span-2">
      <h2 id="visit-detail-heading" className="text-base font-bold text-brand-navy">Visits, time and meal logging</h2>
      <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <h3 className="mb-1 text-sm font-semibold text-brand-navy">Visits and time by page</h3>
          <p className="mb-1.5 text-xs text-text-secondary">Repeat visits count here. Typical stay is the median time spent on one visit to a page.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border-default text-xs text-text-secondary">
                <tr><th scope="col" className="py-2 pr-2 text-left">Page</th><th scope="col" className="px-2 py-2 text-right">Visits</th><th scope="col" className="px-2 py-2 text-right">Typical stay</th><th scope="col" className="py-2 pl-2 text-right">Share of time</th></tr>
              </thead>
              <tbody>{[...byPeople].sort((a, b) => b.stays - a.stays).map(row =>
                <tr key={row.page} className="border-b border-border-divider last:border-b-0">
                  <th scope="row" className="py-2 pr-2 text-left font-medium text-brand-navy">{row.label}</th>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtCount(row.stays)}</td>
                  <td className="px-2 py-2 text-right">{row.stays ? fmtDuration(row.medianSeconds) : '–'}</td>
                  <td className="py-2 pl-2 text-right tabular-nums">{fmtPct(row.timeShare, 1)}</td>
                </tr>)}</tbody>
            </table>
          </div>
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold text-brand-navy">Meal logging among visitors</h3>
          <p className="mb-1.5 text-xs text-text-secondary">People who opened a page and logged the corresponding meal type in the same date range. Shares are hidden for groups under five.</p>
          <ul className="grid list-none gap-2 p-0">
            {conversion.map(row => <li key={row.label} className="flex flex-wrap justify-between gap-x-4 text-sm">
              <span>{row.label}</span>
              <span className="tabular-nums">{fmtCount(row.loggers)} of {fmtCount(row.viewers)}{row.pct === null ? '' : ` (${fmtPct(row.pct, 1)})`}</span>
            </li>)}
          </ul>
        </div>
      </div>
    </Panel>}
  </>
}
