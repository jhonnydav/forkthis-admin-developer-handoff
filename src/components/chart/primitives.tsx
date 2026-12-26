import clsx from 'clsx'
import type { ReactNode } from 'react'
import { CHART_OTHER, CHART_PALETTE, COLORS } from '@/theme/tokens'
import { Panel } from '@/components/ui/Panel'

/**
 * Shared chart chrome.
 *
 * Two rules hold across every chart in the console and are easier to keep by
 * building them in here than by remembering them per screen:
 *
 * 1. **Text wears text tokens, never the series colour.** A coloured swatch
 *    beside a label carries identity; the label itself stays in ink.
 * 2. **Exact semantic data remains available.** It is the relief for anyone who cannot
 *    separate two hues, and the thing that makes a chart checkable.
 */

/**
 * Identity hue for series `i`, or the neutral residual past the palette.
 *
 * It does NOT wrap. Cycling would hand two distinct entities the same hue
 * with no signal that it had happened — worse than admitting the palette is
 * full. Past the four identity slots the answer is the "Other" neutral, and
 * the real fix at the call site is `topWithOther`, which folds the tail into
 * a labelled bucket instead of asking for a fifth colour.
 */
export const ORANGE_ANALYTICS_PALETTE = [COLORS.accent, COLORS.brandNavy, "#5D89C6", "#B94708"] as const

export const seriesColor = (i: number, palette: readonly string[] = CHART_PALETTE): string =>
  i < palette.length ? palette[i] : CHART_OTHER

/** Ink for standalone trend lines, never an outline on a filled metric. */
export const seriesOutline = (i: number): string => i === 0 ? COLORS.metricTealInk : seriesColor(i)

export function ChartFrame({
  title,
  note,
  takeaway,
  children,
  table,
  actions,
  emphasis = 'default',
}: {
  title: string
  note?: string
  /**
   * The answer, in one plain sentence, above the chart ("Active users are up
   * 12% on the last 30 days."). A chart makes a reader work out the finding;
   * this states it, and the chart is the evidence. Written for someone who
   * has never read a chart in this console — no metric names, no jargon.
   */
  takeaway?: string
  children: ReactNode
  /** Exact rows remain available as a semantic table without changing the plot. */
  table?: { headers: string[]; rows: (string | number)[][] }
  actions?: ReactNode
  /**
   * `lead` marks the one panel that answers the page's own title question.
   *
   * Every chart used to sit in an identical hairline card, so a page of six
   * was six things of equal weight and nothing was primary — the reader had
   * to work out where to look. One panel per page now gets more room and
   * the raised elevation; the rest stay quiet. Two weights, not five: a
   * hierarchy with a step in it, not a gradient.
   */
  emphasis?: 'lead' | 'default'
}) {
  const lead = emphasis === 'lead'

  return (
    <Panel
      as="section"
      padding={lead ? 'md' : 'sm'}
      className={clsx('flex min-w-0 flex-col' , lead && 'border-border-strong')}
    >
      <header className="mb-2 flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        {/* With a takeaway the sentence is the message and the title is just
            the label for the picture beneath it, so it steps back; with none,
            the title has to carry the panel. */}
        <h3
          className={clsx(
            'min-w-0',
            takeaway
              ? 'text-[13px] font-semibold text-text-secondary'
              : lead
                ? 'text-[17px] font-bold tracking-[-0.02em] text-text-primary'
                : 'text-[15px] font-bold text-text-primary',
          )}
        >
          {title}
        </h3>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>

      {takeaway && (
        <p
          className={clsx(
            'mb-2.5 font-bold leading-snug tracking-[-0.02em] text-text-primary',
            lead ? 'text-[17px] sm:text-[19px]' : 'text-[15px] sm:text-[16px]',
          )}
        >
          {takeaway}
        </p>
      )}

      <div className="min-w-0 flex-1">{children}</div>
      {table && <div className="sr-only"><DataTable {...table} label={`${title} exact values`} /></div>}

      {/* The explanation sits *below* the chart, not above it: the chart is
          the claim, the sentence is the footnote that qualifies it. */}
      {note && (
        <p className="mt-2 border-t border-border-divider pt-2 text-[12px] leading-snug text-text-secondary">
          {note}
        </p>
      )}
    </Panel>
  )
}

export function DataTable({ headers, rows, label }: { headers: string[]; rows: (string | number)[][]; label?:string }) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-border-divider text-text-secondary">
            {headers.map((h) => (
              <th key={h} scope="col" className="px-2 py-1.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border-divider last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="px-2 py-1.5 text-text-primary">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export type LegendItem = { label: string; baseline?: boolean }

/**
 * A legend is present whenever there are two or more series, so identity is
 * never carried by colour alone. One series needs none — the title names it.
 *
 * A `baseline` entry gets the muted dashed swatch the chart actually draws.
 * A legend whose swatch does not match its mark is worse than no legend: it
 * tells the reader to look for a colour that is not on the chart.
 */
export function Legend({ labels, className = 'mt-3', palette }: { labels: (string | LegendItem)[]; className?: string; palette?: readonly string[] }) {
  if (labels.length < 2) return null
  const items: LegendItem[] = labels.map((l) => (typeof l === 'string' ? { label: l } : l))
  let hue = 0
  return (
    <ul className={clsx(className, 'flex flex-wrap gap-x-4 gap-y-1')}>
      {items.map((item) => {
        const swatch = item.baseline ? null : seriesColor(hue++, palette)
        return (
          <li
            key={item.label}
            className="flex items-center gap-1.5 text-[11px] text-text-secondary"
          >
            {swatch ? (
              <span
                aria-hidden
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: swatch }}
              />
            ) : (
              <span
                aria-hidden
                className="inline-block h-0 w-3.5 border-t-2 border-dashed"
                style={{ borderColor: 'var(--color-text-secondary)', opacity: 0.6 }}
              />
            )}
            {item.label}
          </li>
        )
      })}
    </ul>
  )
}

/** `left`/`top` are CSS lengths (px or %), so a caller can position against
 * either the SVG's user units or the rendered box without converting. */
export function Tooltip({
  left,
  top,
  children,
}: {
  left: string
  top: string
  children: ReactNode
}) {
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-lg border border-border-default bg-surface-card px-2 py-1 text-[11px] text-text-primary"
      style={{ left, top, transform: 'translate(-50%, -115%)' }}
    >
      {children}
    </div>
  )
}

export const fmtCount = (n: number): string => n.toLocaleString()
export const fmtPct = (n: number, dp = 1): string => `${n.toFixed(dp)}%`
export const fmtRatio = (n: number): string => n.toFixed(2)
export const fmtUsd = (n: number): string =>
  n < 1 ? `$${n.toFixed(3)}` : `$${n.toFixed(2)}`
export const fmtDuration = (seconds: number): string => {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}m ${String(s).padStart(2, '0')}s`
}
export const shortDate = (iso: string): string =>
  new Date(`${iso}T00:00:00.000Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
