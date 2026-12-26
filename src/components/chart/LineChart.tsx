import { useState } from 'react'
import {
  LineChart as RLineChart,
  CartesianGrid,
  Area,
  ComposedChart,
  Line,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Legend, seriesColor, seriesOutline, shortDate } from '@/components/chart/primitives'
import { Chip } from '@/components/ui'
import {
  AXIS_TICK,
  ChartContainer,
  ChartTooltipBox,
  EmptyBox,
  GRID_STROKE,
  REFERENCE_STROKE,
  RULE_CURSOR,
  RULE_DASH,
  VALUE_AXIS_WIDTH,
  axisNumber,
  niceMax,
  useChartAnimation,
} from '@/components/chart/kit'
import type { TimePoint } from '@/lib/metrics/window'

export type LineSeries = {
  label: string
  points: TimePoint[]
  format?: (n: number) => string
  /** Drawn dashed and muted — for a previous-period baseline, never for a
   * measure that stands on its own. */
  baseline?: boolean
}

const defaultFormat = (n: number) => n.toLocaleString()

/**
 * Multi-series line chart on Recharts, in the Swift Charts grammar the
 * consumer app's Track charts use: trailing value axis, hairline rules, no
 * vertical grid, and a vertical rule under the pointer. Lines only — there is
 * no filled area under them (2026-10-30): a fill reads as a second chart, and
 * the line already carries the shape.
 *
 * One y-axis, always. Two measures of different scale get two charts — a
 * second axis makes any pair of lines cross wherever the author chose the
 * scales to make them cross, which is the most common way a chart lies.
 *
 * Keyboard: Recharts' accessibility layer makes the plot one tab stop and
 * arrow keys step the tooltip across points. The text summary below and every
 * ChartFrame's semantic exact-value table are the non-visual route.
 */
export function LineChart({
  series: all,
  height = 210,
  palette,
}: {
  series: LineSeries[]
  /** Taller where it sits beside a panel that is taller than a line chart. */
  height?: number
  palette?: readonly string[]
}) {
  /** A previous-period line is an extra thing to read, so it starts hidden and
   * the reader asks for it. The chart answers one question by default. */
  const [compare, setCompare] = useState(false)
  const hasBaseline = all.some((s) => s.baseline)
  const series = all.filter((s) => !s.baseline || compare)
  const animate = useChartAnimation()
  const points = series[0]?.points ?? []
  if (points.length === 0) return <EmptyBox>No data in this range.</EmptyBox>

  /** Baselines are drawn grey, so they must not consume a palette slot —
   * otherwise a two-series chart with one baseline paints its real series
   * orange and its next one violet, skipping blue. */
  const hueOf = (si: number) => series.slice(0, si).filter((s) => !s.baseline).length
  const colorOf = (si: number) => (series[si].baseline ? REFERENCE_STROKE : seriesColor(hueOf(si), palette))

  const data = points.map((p, i) => ({
    date: p.date,
    ...Object.fromEntries(series.map((s, si) => [`s${si}`, s.points[i]?.value ?? 0])),
  }))
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.value))))
  const tickIdx = [
    0,
    Math.floor(points.length / 3),
    Math.floor((points.length * 2) / 3),
    points.length - 1,
  ]

  return (
    <div>
      <ChartContainer height={height}>
        <ComposedChart
          data={data}
          margin={{ top: 14, right: 0, bottom: 0, left: 0 }}
          accessibilityLayer
          role="group"
          aria-label={series.map((s) => s.label).join(', ')}
        >
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis
            dataKey="date"
            ticks={[...new Set(tickIdx.map((i) => points[i].date))]}
            interval={0}
            tickFormatter={shortDate}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_STROKE }}
            tickMargin={8}
            padding={{ left: 12, right: 12 }}
          />
          <YAxis
            orientation="right"
            width={VALUE_AXIS_WIDTH}
            domain={[0, max]}
            tickCount={5}
            tickFormatter={axisNumber}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <RTooltip
            cursor={RULE_CURSOR}
            isAnimationActive={false}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  label={shortDate(String(label))}
                  rows={series.map((s, si) => ({
                    key: s.label,
                    name: s.label,
                    value: (s.format ?? defaultFormat)(Number(payload[0].payload[`s${si}`] ?? 0)),
                    color: colorOf(si),
                  }))}
                />
              ) : null
            }
          />
          {/* A quiet fill under the lead series gives the line a body; it is
              decoration, so it carries no tooltip, legend entry or animation. */}
          {series.length <= 2 && series[0] && !series[0].baseline && (
            <Area
              dataKey="s0"
              type="monotone"
              stroke="none"
              fill={colorOf(0)}
              fillOpacity={0.22}
              isAnimationActive={false}
              activeDot={false}
              legendType="none"
              tooltipType="none"
            />
          )}
          {series.map((s, si) => (
            <Line
              key={s.label}
              dataKey={`s${si}`}
              name={s.label}
              type="monotone"
              stroke={s.baseline ? REFERENCE_STROKE : (palette ? seriesColor(hueOf(si), palette) : seriesOutline(hueOf(si)))}
              strokeWidth={2}
              strokeOpacity={s.baseline ? 0.45 : 1}
              strokeDasharray={s.baseline ? RULE_DASH : undefined}
              strokeLinecap="round"
              dot={false}
              activeDot={{
                r: 4,
                fill: colorOf(si),
                stroke: s.baseline ? REFERENCE_STROKE : (palette ? seriesColor(hueOf(si), palette) : seriesOutline(hueOf(si))),
                strokeWidth: 1.5,
              }}
              isAnimationActive={animate}
            />
          ))}
        </ComposedChart>
      </ChartContainer>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Legend
          className=""
          labels={series.map((s) => ({ label: s.label, baseline: s.baseline }))}
          palette={palette}
        />
        {hasBaseline && (
          <Chip selected={compare} onClick={() => setCompare((c) => !c)}>
            Compare with the period before
          </Chip>
        )}
      </div>

      {/* The pointer tooltip is visual, so the series is also read out as
          text. Every ChartFrame with exact rows carries a semantic data table. */}
      <p className="sr-only">
        {series
          .map(
            (s) =>
              `${s.label}: ${s.points.length} points, from ${shortDate(s.points[0]?.date ?? '')} to ${shortDate(
                s.points[s.points.length - 1]?.date ?? '',
              )}. Highest ${Math.max(...s.points.map((p) => p.value))}, lowest ${Math.min(
                ...s.points.map((p) => p.value),
              )}.`,
          )
          .join(' ')}
      </p>
    </div>
  )
}

/** A single-series sparkline for stat tiles — no axes, no legend, no hover.
 * It carries shape, not values; the number beside it carries the value. */
export function Sparkline({ points }: { points: TimePoint[] }) {
  if (points.length < 2) return null
  return (
    <RLineChart
      width={96}
      height={26}
      data={points}
      margin={{ top: 3, right: 2, bottom: 3, left: 2 }}
      aria-hidden
      accessibilityLayer={false}
    >
      <YAxis hide domain={[0, 'dataMax']} />
      <Line
        dataKey="value"
        type="monotone"
        stroke={seriesOutline(0)}
        strokeWidth={2}
        strokeLinecap="round"
        dot={false}
        activeDot={false}
        isAnimationActive={false}
      />
    </RLineChart>
  )
}
