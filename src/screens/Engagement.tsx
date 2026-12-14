import { useMemo } from 'react'
import { population } from '@/data/population'
import { tracking } from '@/data/tracking'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import {
  medianSessionSeconds,
  onboardingCompletionPct,
  onboardingFunnel,
  sessionCount,
  sessionSeries,
} from '@/lib/metrics/engagement'
import { appUsageChange, trackingFor } from '@/lib/metrics/tracking'
import { assistantStats } from '@/lib/metrics/ai'
import { delta, rangeLength } from '@/lib/metrics/window'
import { trendSentence } from '@/lib/plain'
import { LineChart } from '@/components/chart/LineChart'
import { RingGrid } from '@/components/chart/RingGrid'
import { StepColumns, stepsFromFunnel } from '@/components/chart/StepColumns'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, PageHeader, ScopeNote } from '@/components/chart/FilterBar'
import {
  ChartFrame,
  fmtCount,
  fmtDuration,
  fmtPct,
  shortDate,
} from '@/components/chart/primitives'

/**
 * §7.3 A-12 — How people use it: what they do once they are in, and where
 * they drop out. ("Sessions" are called visits on screen, the way the people
 * who use the app would say it.)
 */
export function Engagement() {
  const filters = useFilters()
  const range = filters.range
  const days = rangeLength(range)
  /** One narrowing for the whole page — every metric below reads `pop`, so a
   * metric cannot forget to honour the active filter. */
  const pop = useMemo(() => filterPopulation(population, filters), [filters])
  const track = useMemo(() => trackingFor(tracking, pop), [pop])

  const visits = useMemo(() => sessionSeries(pop, range), [pop, range])
  const visitsPrev = useMemo(() => sessionSeries(pop, range, 1), [pop, range])
  const usage = useMemo(() => appUsageChange(pop, track, range), [pop, track, range])
  const funnel = useMemo(() => onboardingFunnel(pop), [pop])
  const assistant = useMemo(() => assistantStats(pop, range), [pop, range])

  const visitsNow = sessionCount(pop, range)
  const worst = funnel.reduce<(typeof funnel)[number] | null>(
    (acc, s) => (s.dropOffPct !== null && s.dropOffPct > (acc?.dropOffPct ?? -1) ? s : acc),
    null,
  )
  const before = worst ? funnel[funnel.findIndex((s) => s.step === worst.step) - 1] : undefined
  const topUse = usage[0]
  const mover = [...usage].sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before))[0]

  return (
    <div>
      <PageHeader
        title="App usage"
        description="What people do once they are in the app, and where they drop out."
        controls={<FilterBar families={['audience']} />}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile
          label={`Visits, last ${days} days`}
          value={fmtCount(visitsNow)}
          delta={delta(visitsNow, sessionCount(pop, range, 1))}
          deltaLabel={`vs previous ${days} days`}
        />
        <StatTile
          label="Typical visit length"
          value={fmtDuration(medianSessionSeconds(pop, range))}
          delta={delta(medianSessionSeconds(pop, range), medianSessionSeconds(pop, range, 1))}
          deltaLabel={`vs previous ${days} days`}
        />
        <StatTile
          label="Finished setting up"
          value={fmtPct(onboardingCompletionPct(pop))}
          sub="Everyone who has signed up"
        />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartFrame
          title="Visits each day"
          takeaway={trendSentence('Visits', delta(visitsNow, sessionCount(pop, range, 1)), days)}
          table={{
            headers: ['Date', 'Visits', 'Period before'],
            rows: visits.map((d, i) => [shortDate(d.date), d.value, visitsPrev[i]?.value ?? '—']),
          }}
        >
          <LineChart
            height={290}
            series={[
              { label: 'Visits', points: visits },
              { label: 'Period before', points: visitsPrev, baseline: true },
            ]}
          />
        </ChartFrame>

        {/* A visit can include several things, so these do not add to 100%.
            The change from the period before is written into each label —
            one number per row, instead of a second chart to compare. */}
        <ChartFrame
          title="What people do in the app"
          takeaway={
            topUse
              ? `${topUse.label} is in ${fmtPct(topUse.now, 0)} of visits${mover && mover.label !== topUse.label && Math.abs(mover.now - mover.before) >= 1 ? `; ${mover.label.toLowerCase()} changed the most (${mover.now >= mover.before ? 'up' : 'down'} ${Math.abs(mover.now - mover.before).toFixed(0)} points)` : ''}.`
              : undefined
          }
          note="Share of visits that included each thing; one visit can include several. The note under each ring is how many points it moved since the period before."
          table={{
            headers: ['What', 'This period', 'Period before', 'Change'],
            rows: usage.map((u) => [
              u.label,
              `${u.now.toFixed(1)}%`,
              `${u.before.toFixed(1)}%`,
              `${u.now - u.before >= 0 ? '+' : ''}${(u.now - u.before).toFixed(1)} points`,
            ]),
          }}
        >
          <RingGrid
            items={usage.map((u) => {
              const d = u.now - u.before
              return {
                label: u.label,
                value: u.now,
                note: Math.abs(d) < 1 ? 'No change' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)} points`,
              }
            })}
          />
        </ChartFrame>
      </div>

      <div className="mb-6">
        <div>
          <ChartFrame
            actions={<ScopeNote>All time</ScopeNote>}
            title="Setting up: where people drop out"
            emphasis="lead"
            takeaway={
              worst && before
                ? `The biggest loss is between “${before.label}” and “${worst.label}”: ${fmtPct(worst.dropOffPct ?? 0, 0)} of people stop there.`
                : undefined
            }
            note="Each step counts everyone who got that far."
            table={{
              headers: ['Step', 'People', 'Share', 'Lost here'],
              rows: funnel.map((s) => [
                s.label,
                s.reached,
                `${s.reachedPct.toFixed(1)}%`,
                s.dropOffPct === null ? '–' : `${s.dropOffPct.toFixed(1)}%`,
              ]),
            }}
          >
            <StepColumns steps={stepsFromFunnel(funnel)} />
          </ChartFrame>
        </div>

      </div>

      <div className="mb-6">
        {/* "Left scope" used to read as an error rate. It is a to-do list:
            the questions people expect the assistant to answer and it
            declines. Cost per answer lives in the table view; it is the same
            across models and does not need a panel. */}
        <ChartFrame
          title="Ask ForkThis!"
          takeaway={
            assistant.turns === 0
              ? 'Nobody asked ForkThis! anything in this period.'
              : `${fmtPct(assistant.boundaryPct, 0)} of questions were outside what it can answer — those are the topics people expect it to cover.`
          }
          table={{
            headers: ['Measure', 'Value'],
            rows: [
              ['Questions asked', assistant.turns],
              
              ['Outside what it can answer', fmtPct(assistant.boundaryPct)],
            ],
          }}
        >
          <div className="grid grid-cols-2 gap-x-6 gap-y-5">
            {[
              { label: 'Questions asked', value: fmtCount(assistant.turns) },
              { label: 'Outside what it can answer', value: fmtPct(assistant.boundaryPct, 0) },
            ].map((s) => (
              <div key={s.label}>
                <div className="text-[24px] font-bold leading-none tabular-nums text-text-primary">
                  {s.value}
                </div>
                <div className="mt-1 text-[12px] leading-snug text-text-secondary">{s.label}</div>
              </div>
            ))}
          </div>
        </ChartFrame>
      </div>
    </div>
  )
}
