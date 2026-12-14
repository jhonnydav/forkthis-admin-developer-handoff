import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'
import { Panel } from '@/components/ui'
import { Sparkline } from '@/components/chart/LineChart'
import { DeltaChip } from '@/components/chart/StatTile'
import type { TimePoint } from '@/lib/metrics/window'

export type AreaMetric = { label: string; value: ReactNode; delta?: number | null }
export type AreaHighlight = { label: string; detail: string; to: string }

/**
 * A summary of one part of the console that leads to its detail page: a
 * sentence saying what the numbers mean, the figures with how they moved, a
 * trend line, and the two or three things most worth opening next, each a link.
 */
export function AreaCard({
  title,
  icon,
  to,
  linkLabel,
  headline,
  trend,
  trendLabel,
  metrics,
  highlights,
}: {
  title: string
  icon: IconName
  to: string
  linkLabel: string
  headline: string
  trend?: TimePoint[]
  trendLabel?: string
  metrics: AreaMetric[]
  highlights: AreaHighlight[]
}) {
  return (
    <Panel as="section" aria-label={`${title} summary`} padding="lg" className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-icon-well text-icon-well-ink">
            <HugeiconsIcon icon={AppIcons[icon]} size={17} strokeWidth={1.8} />
          </span>
          <h3 className="text-[17px] font-bold tracking-[-0.02em] text-brand-navy">{title}</h3>
        </div>
        <Link
          to={to}
          className="inline-flex items-center gap-1 rounded-md text-[13px] font-semibold text-text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
        >
          {linkLabel}
          <span aria-hidden>→</span>
        </Link>
      </header>

      <div className="mt-3 flex items-start justify-between gap-4">
        <p className="text-[14px] font-medium leading-snug text-text-primary">{headline}</p>
        {trend && trend.length > 1 && (
          <figure className="shrink-0 text-right" aria-label={trendLabel}>
            <Sparkline points={trend} />
            {trendLabel && <figcaption className="text-[11px] text-text-tertiary">{trendLabel}</figcaption>}
          </figure>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-y border-border-divider py-3.5">
        {metrics.map((m) => (
          <div key={m.label} className="min-w-0">
            <dt className="truncate text-[12px] font-medium text-text-secondary">{m.label}</dt>
            <dd className="mt-1 truncate text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-text-primary">{m.value}</dd>
            {m.delta !== undefined && m.delta !== null && (
              <div className="mt-1.5 text-[11px]">
                <DeltaChip delta={m.delta} label="vs before" />
              </div>
            )}
          </div>
        ))}
      </dl>

      <div className="mt-3 flex flex-1 flex-col">
        <p className="eyebrow pb-1">Worth a look</p>
        <ul className="flex flex-col divide-y divide-border-divider">
          {highlights.map((h) => (
            <li key={h.label}>
              <Link
                to={h.to}
                className="group flex items-center gap-3 rounded-md py-2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-text-primary group-hover:underline">{h.label}</span>
                  <span className="block text-[12px] leading-snug text-text-secondary">{h.detail}</span>
                </span>
                <span aria-hidden className="text-text-tertiary transition-transform group-hover:translate-x-0.5">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}
