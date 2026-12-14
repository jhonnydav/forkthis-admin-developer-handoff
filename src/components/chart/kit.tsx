import { EmptyState } from '@/components/ui/Feedback'
import { cloneElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'

/**
 * Recharts kit for the console (2026-10-30).
 *
 * Ported from app-web's `charts/Chart.tsx`, which moved every Track chart to
 * Recharts in the "Swift Charts look": a value axis on the trailing edge with
 * hairline rules, no vertical grid, rounded-top columns, a dashed rule for a
 * reference line, a vertical rule under the pointer instead of a filled band,
 * The console keeps its own palette
 * (`CHART_PALETTE` / `CHART_SEQUENTIAL`) — only the grammar is shared.
 *
 * Every colour is written here as a token. Recharts ships defaults for the
 * grid, the cursor, the active dot and the tooltip; none is left to them.
 */

/** Tick text for every axis. */
export const AXIS_TICK = {
  fill: 'var(--color-text-secondary)',
  fontSize: 10,
} as const

export const GRID_STROKE = 'var(--color-border-divider)'
export const REFERENCE_STROKE = 'var(--color-text-secondary)'
/** The dashed rule for a reference line. */
export const RULE_DASH = '4 4'
/** The vertical rule under the pointer. */
export const RULE_CURSOR = {
  stroke: 'var(--color-text-secondary)',
  strokeOpacity: 0.5,
  strokeWidth: 1,
} as const
/** Width of the trailing value axis. */
export const VALUE_AXIS_WIDTH = 36
/** Columns that are not the hovered one fade to this. */
export const UNSELECTED_OPACITY = 0.35

/** 1.2k for 1,200: the value axis stays narrow at any magnitude. */
export const axisNumber = (v: number): string =>
  v >= 1000 ? `${(Math.round(v / 100) / 10).toString()}k` : String(Math.round(v))

/** Rounded "nice" ceiling, so the axis reads 40 / 80 rather than 37 / 74. */
export function niceMax(v: number): number {
  if (v <= 0) return 1
  const mag = 10 ** Math.floor(Math.log10(v))
  const step = [1, 2, 2.5, 5, 10].find((s) => v <= s * mag) ?? 10
  return step * mag
}

/** False under reduced motion: series draw in their final state. It is also
 * what keeps the chart tests from asserting against a half-drawn frame. */
export function useChartAnimation(): boolean {
  const [reduced, setReduced] = useState(() => {
    try {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true
    } catch {
      return true
    }
  })
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return !reduced
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      const next = { width: Math.round(rect.width), height: Math.round(rect.height) }
      setSize((prev) => (prev.width === next.width && prev.height === next.height ? prev : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

type SizedChart = ReactElement<{ width?: number; height?: number }>

/**
 * Measures itself and hands the chart a width and a height.
 *
 * Recharts' `ResponsiveContainer` reports 0×0 wherever there is no layout
 * (tests, a hidden tab) and then draws nothing. This falls back to a stated
 * size, so the chart always has marks — and so the sr-only summaries and
 * "Show data" tables beside it never describe a blank box.
 */
export function ChartContainer({
  height,
  fallbackWidth = 640,
  className,
  children,
}: {
  height: number
  fallbackWidth?: number
  className?: string
  children: SizedChart
}) {
  const [ref, measured] = useElementSize<HTMLDivElement>()
  const width = measured.width > 0 ? measured.width : fallbackWidth
  return (
    <div
      ref={ref}
      data-slot="chart"
      className={`relative w-full min-w-0 text-[11px] [&_.recharts-layer]:outline-none [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none ${className ?? ''}`}
      style={{ height }}
    >
      {cloneElement(children, { width, height })}
    </div>
  )
}

/** The tooltip's look, used by every chart's Recharts `content`. */
export function ChartTooltipBox({
  label,
  rows,
  footer,
}: {
  label?: ReactNode
  rows: { key: string; name: ReactNode; value: ReactNode; color?: string }[]
  footer?: ReactNode
}) {
  return (
    <div
      data-slot="chart-tooltip"
      className="pointer-events-none grid min-w-[7.5rem] gap-1 rounded-lg border border-border-default bg-surface-card px-2 py-1 text-[11px] text-text-primary"
    >
      {label && <div className="font-semibold">{label}</div>}
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-1.5">
          {row.color && (
            <span
              aria-hidden
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ background: row.color }}
            />
          )}
          <span className="min-w-0 flex-1 text-text-secondary">{row.name}</span>
          <span className="tabular-nums">{row.value}</span>
        </div>
      ))}
      {footer && (
        <div className="mt-0.5 border-t border-border-divider pt-0.5 text-text-secondary">
          {footer}
        </div>
      )}
    </div>
  )
}

export function EmptyBox({ children }: { children: ReactNode }) {
  return <EmptyState headingLevel={4} title={children} description="Choose a different period or adjust the filters." className="ui-empty-compact" />
}
