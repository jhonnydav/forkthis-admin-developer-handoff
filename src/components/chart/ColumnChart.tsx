import { Bar, BarChart, CartesianGrid, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Legend, seriesColor, shortDate } from '@/components/chart/primitives'
import {
  AXIS_TICK,
  ChartContainer,
  ChartTooltipBox,
  EmptyBox,
  GRID_STROKE,
  VALUE_AXIS_WIDTH,
  axisNumber,
  niceMax,
  useChartAnimation,
} from '@/components/chart/kit'

export type ColumnRow = { date: string; parts: { label: string; value: number }[] }

/**
 * Stacked columns over time — for a partition that really does sum to a
 * whole on each day (new vs returning, published-by-author per week).
 *
 * Vertical, not the horizontal row-per-day list this replaced: time reads
 * left-to-right, and thirty stacked rows made a *sequence* look like a
 * *ranking*. Segments carry a 1px surface gap so two adjacent hues stay
 * separable for a colour-blind reader, and the top segment is rounded in the
 * Swift Charts manner.
 *
 * Keyboard: Recharts' accessibility layer makes the plot one tab stop and
 * arrow keys step the tooltip across columns — one stop in place of the
 * focusable group per column this had, which at thirty columns was thirty
 * tab stops.
 */
export function ColumnChart({
  rows,
  seriesLabels,
  format = (n) => n.toLocaleString(),
  palette,
}: {
  rows: ColumnRow[]
  seriesLabels: string[]
  format?: (n: number) => string
  palette?: readonly string[]
}) {
  const animate = useChartAnimation()
  if (rows.length === 0) return <EmptyBox>No data in this range.</EmptyBox>

  const data = rows.map((r) => ({
    date: r.date,
    ...Object.fromEntries(
      seriesLabels.map((l) => [l, r.parts.find((p) => p.label === l)?.value ?? 0]),
    ),
  }))
  const totals = rows.map((r) => r.parts.reduce((s, p) => s + p.value, 0))
  const max = niceMax(Math.max(1, ...totals))
  const tickIdx = [0, Math.floor(rows.length / 2), rows.length - 1]
  const lastIdx = seriesLabels.length - 1

  return (
    <div>
      <div role="region" aria-label="Column chart plot" tabIndex={0} className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-focus"><div data-compact-column-plot className="mx-auto w-full" style={{ minWidth: Math.max(160, rows.length * 14 + VALUE_AXIS_WIDTH), maxWidth: Math.max(160, rows.length * 54 + VALUE_AXIS_WIDTH) }}><ChartContainer height={210}>
        <BarChart
          data={data}
          margin={{ top: 14, right: 0, bottom: 0, left: 0 }}
          barCategoryGap="12%"
          accessibilityLayer
          role="group"
          aria-label={seriesLabels.join(', ')}
        >
          <CartesianGrid vertical={false} stroke={GRID_STROKE} />
          <XAxis
            dataKey="date"
            ticks={[...new Set(tickIdx.map((i) => rows[i].date))]}
            interval={0}
            tickFormatter={shortDate}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_STROKE }}
            tickMargin={8}
          />
          <YAxis
            orientation="right"
            width={VALUE_AXIS_WIDTH}
            domain={[0, max]}
            tickCount={3}
            tickFormatter={axisNumber}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <RTooltip
            cursor={{ fill: 'var(--color-background-warm)', opacity: 0.7 }}
            isAnimationActive={false}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null
              const row = payload[0].payload as Record<string, number>
              const total = seriesLabels.reduce((s, l) => s + (row[l] ?? 0), 0)
              return (
                <ChartTooltipBox
                  label={shortDate(String(label))}
                  rows={seriesLabels.map((l, i) => ({
                    key: l,
                    name: l,
                    value: format(row[l] ?? 0),
                    color: seriesColor(i, palette),
                  }))}
                  footer={`Total ${format(total)}`}
                />
              )
            }}
          />
          {seriesLabels.map((l, i) => (
            <Bar
              key={l}
              dataKey={l}
              stackId="parts"
              fill={seriesColor(i, palette)}
              stroke="var(--color-surface-card)"
              strokeWidth={1}
              radius={i === lastIdx ? [3, 3, 0, 0] : 0}
              maxBarSize={48}
              isAnimationActive={animate}
            />
          ))}
        </BarChart>
      </ChartContainer></div></div>

      <Legend labels={seriesLabels} palette={palette} />
    </div>
  )
}
