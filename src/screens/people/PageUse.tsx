import { useMemo } from 'react'
import { pageViews } from '@/data/pages'
import type { Population } from '@/models/population'
import type { Tracking } from '@/models/tracking'
import { pageSummary, pageViewsFor, reachOf, staysIn, viewToLog } from '@/lib/metrics/pages'
import type { Range } from '@/lib/metrics/window'
import { ChartFrame, fmtCount, fmtDuration, fmtPct } from '@/components/chart/primitives'

/** Page views are joined to the same audience and date range as the rest of People. */
export function PageUse({ pop, track, range }: { pop: Population; track: Tracking; range: Range }) {
  const stays = useMemo(() => staysIn(pop, pageViewsFor(pageViews, pop), range), [pop, range])
  const reach = useMemo(() => reachOf(stays), [stays])
  const byPeople = useMemo(() => pageSummary(stays)
    .sort((a, b) => b.people - a.people || a.label.localeCompare(b.label)), [stays])
  const conversion = useMemo(() => viewToLog(reach, track, pop, range), [reach, track, pop, range])
  const active = reach.active.size

  return <section aria-labelledby="page-use-title" className="mb-6">
    <h2 id="page-use-title" className="mb-3 text-lg font-bold text-brand-navy">Page usage</h2>
    <ChartFrame
      title="Who uses each page"
      emphasis="lead"
      note={active > 0 ? 'Sample data. Each person counts once per page, even after repeat visits. People can appear on more than one page.' : undefined}
    >
      {active === 0
        ? <p className="py-3 text-sm text-text-secondary">No page visits for this audience in the selected date range.</p>
        : <>
            <p className="mb-4 text-sm text-text-secondary">
              Share of <strong className="font-semibold text-brand-navy">{fmtCount(active)} active people</strong> who opened each page.
            </p>
            <div role="region" aria-label="Page reach chart" tabIndex={0}
              className="overflow-x-auto rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <div className="relative min-w-[35rem] pl-10 sm:pr-2">
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-7 h-44 sm:h-52">
                  {[100, 75, 50, 25, 0].map(mark => <div key={mark}
                    className="absolute left-0 right-1 flex -translate-y-1/2 items-center gap-2"
                    style={{ top: `${100 - mark}%` }}>
                    <span className="w-8 shrink-0 text-right text-[10px] font-medium tabular-nums text-text-tertiary">{mark}%</span>
                    <span className={mark === 0 ? 'h-px flex-1 bg-border-strong' : 'h-px flex-1 bg-border-divider'} />
                  </div>)}
                </div>
                <ul aria-label="Unique people by page" className="relative m-0 grid list-none grid-cols-7 gap-2 p-0 sm:gap-3">
                  {byPeople.map(row => {
                    const share = row.people / active * 100
                    return <li key={row.page} className="grid min-w-0 grid-rows-[1.75rem_auto_auto] justify-items-center text-center">
                      <span className="self-start whitespace-nowrap text-[11px] font-semibold tabular-nums text-brand-navy sm:text-xs">
                        {fmtCount(row.people)} <span className="sr-only">people</span> <span className="font-normal text-text-secondary">({fmtPct(share, 1)})</span>
                      </span>
                      <div aria-hidden="true" className="relative h-44 w-full sm:h-52">
                        <div data-chart-column className="absolute bottom-0 left-1/2 w-3/5 max-w-16 -translate-x-1/2 rounded-t-md bg-primary" style={{ height: `${share}%` }} />
                      </div>
                      <span className="min-w-0 max-w-full break-words px-1 pb-1 pt-2 text-[11px] font-medium leading-snug text-brand-navy sm:text-xs">{row.label}</span>
                    </li>
                  })}
                </ul>
              </div>
            </div>
            <p className="mt-2 text-xs text-text-tertiary sm:hidden">Swipe to see all pages.</p>
          </>}
    </ChartFrame>

    {active > 0 && <details className="mt-4 rounded-2xl border border-border-default bg-surface-card">
      <summary className="cursor-pointer rounded-lg px-4 py-3 text-sm font-semibold text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Visits, time and meal logging</summary>
      <div className="space-y-5 px-4 pb-4 pt-1">
        <div>
          <h3 className="mb-1 text-sm font-semibold text-brand-navy">Visits and time by page</h3>
          <p className="mb-2 text-xs text-text-secondary">Repeat visits count here. Typical stay is the median time spent on one visit to a page.</p>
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
          <p className="mb-2 text-xs text-text-secondary">People who opened a page and logged the corresponding meal type in the same date range. Shares are hidden for groups under five.</p>
          <ul className="grid list-none gap-2 p-0">
            {conversion.map(row => <li key={row.label} className="flex flex-wrap justify-between gap-x-4 text-sm">
              <span>{row.label}</span>
              <span className="tabular-nums">{fmtCount(row.loggers)} of {fmtCount(row.viewers)}{row.pct === null ? '' : ` (${fmtPct(row.pct, 1)})`}</span>
            </li>)}
          </ul>
        </div>
      </div>
    </details>}
  </section>
}
