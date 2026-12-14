import { Button } from "@/components/ui/Button"
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AnimatedFigure } from '@/components/chart/AnimatedFigure'

/**
 * A single headline number.
 *
 * Not every measure deserves a chart — a figure that is read as "is this
 * number OK?" is served better by large type than by a plot. The optional
 * sparkline carries shape only; the number carries the value.
 */
export function StatTile({
  label,
  value,
  sub,
  href,
  spark,
  delta,
  deltaLabel,
  /** Set when a rise is the bad direction (cost, zero-result rate), so the
   * arrow's colour tracks *good vs bad* rather than *up vs down*. */
  invertDelta = false,
}: {
  label: string
  value: string
  /** The section that owns this number, or a supporting figure. */
  sub?: string
  href?: string
  spark?: ReactNode
  /** Percentage change vs the previous period; `null` when there is no
   * baseline to compare against, which is not the same as "no change". */
  delta?: number | null
  deltaLabel?: string
  invertDelta?: boolean
}) {
  /**
   * The number is the tile; everything else is set quietly around it, and the
   * change is written out — "▲ 26.9% vs previous 7 days" — rather than parked
   * in a corner as a bare arrow and a percentage, which read as decoration
   * until you hovered it. Tiles in a row share a height, so a tile with one
   * line of context sits beside one with two without ragged edges.
   */
  const body = (
    <>
      <span className="text-[12px] font-medium text-text-secondary">{label}</span>

      <div className="mt-2 flex items-end justify-between gap-3">
        <AnimatedFigure
          text={value}
          className="text-[26px] font-extrabold sm:text-[32px] leading-none tracking-[-0.04em] tabular-nums text-text-primary"
        />
        {spark && <span className="min-w-0 flex-1 pb-0.5">{spark}</span>}
      </div>

      <div className="mt-3 flex flex-col gap-1 text-[12px] leading-snug">
        {delta !== undefined && delta !== null && (
          <DeltaChip delta={delta} invert={invertDelta} label={deltaLabel} />
        )}
        {sub && <p className="text-text-secondary">{sub}</p>}
        {delta === null && <p className="text-text-tertiary">No earlier period to compare</p>}
      </div>
    </>
  )

  const className =
    'flex h-full flex-col rounded-2xl bg-surface-card p-4 text-left shadow-raised sm:p-5 transition-[background-color,transform] duration-200'

  return href ? (
    <Link to={href} className={`${className} outline-none hover:-translate-y-px hover:border-border-strong hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus active:translate-y-0`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** A change against the previous period, written out: the arrow and size in a
 * small pill, then what it is a change *from*. Shared by the stat tiles and
 * the read-out cards so a change looks the same wherever it appears. */
export function DeltaChip({
  delta,
  invert = false,
  label,
}: {
  delta: number
  invert?: boolean
  label?: string
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5">
      <span
        className={`rounded-full bg-background-warm px-1.5 py-0.5 text-[11px] tabular-nums ${deltaTone(delta, invert)}`}
      >
        <span className="sr-only">{delta >= 0 ? 'Up ' : 'Down '}</span>
        <span aria-hidden>{delta >= 0 ? '▲' : '▼'}</span> {Math.abs(delta).toFixed(1)}%
      </span>
      <span className="text-text-secondary">{label ?? 'vs previous period'}</span>
    </p>
  )
}

/** Under ~1%, a move is noise and colouring it green or red overstates it. */
function deltaTone(delta: number, invert: boolean): string {
  if (Math.abs(delta) < 1) return 'font-semibold text-text-secondary'
  const good = invert ? delta < 0 : delta > 0
  return good
    ? 'font-semibold text-positive-ink'
    : 'font-semibold text-error-red'
}

/** Shared range switcher — filters sit in one row above the charts. */
export function RangePicker({
  value,
  onChange,
  ranges,
  labels,
}: {
  value: number
  onChange: (days: never) => void
  ranges: readonly number[]
  labels: Record<number, string>
}) {
  return (
    <div className="flex gap-1" role="group" aria-label="Date range">
      {ranges.map((r) => (
        <Button variant="plain"
          key={r}
          type="button"
          onClick={() => onChange(r as never)}
          aria-pressed={r === value}
          className={
            r === value
              ? 'rounded-lg border border-border-default bg-background-warm px-2.5 py-1 text-[12px] font-semibold text-text-primary'
              : 'rounded-lg border border-border-default px-2.5 py-1 text-[12px] text-text-secondary'
          }
        >
          {labels[r]}
        </Button>
      ))}
    </div>
  )
}
