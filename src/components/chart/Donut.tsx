import { Button } from "@/components/ui/Button"
import { useState } from 'react'
import { Cell, Pie, PieChart, Tooltip as RTooltip } from 'recharts'
import { seriesColor } from '@/components/chart/primitives'
import { ChartTooltipBox, EmptyBox, useChartAnimation } from '@/components/chart/kit'
import type { Slice } from '@/lib/metrics/window'

const SIZE = 148

/**
 * Donut for a genuine partition — a set of parts that really does sum to the
 * whole, like the platform split or where sessions begin.
 *
 * The usual objection to pies is that people compare angles badly, and it
 * holds. Two things make this one honest: every arc is direct-labelled with
 * its percentage and count in the list beside it, so nobody has to judge an
 * angle to read a value; and it is used *only* where the parts partition.
 * Feature usage, where a session can touch several areas, stays a ranked
 * list — drawing that as a donut would assert a whole that does not exist.
 *
 * The hole carries the total, which is the number a reader wants first and
 * which a pie has nowhere else to put. Recharts' `paddingAngle` is the gap
 * between arcs that keeps two adjacent hues separable without relying on hue.
 */
export function Donut({
  slices,
  total,
  totalLabel,
  onSelect,
  palette,
}: {
  slices: Slice[]
  total?: number
  totalLabel?: string
  onSelect?: (slice: Slice) => void
  palette?: readonly string[]
}) {
  const [hover, setHover] = useState<number | null>(null)
  const animate = useChartAnimation()
  const sum = slices.reduce((s, x) => s + x.value, 0)
  if (sum === 0) return <EmptyBox>Nothing to show.</EmptyBox>

  return (
    <div className="relative mx-auto flex w-full max-w-[34rem] flex-wrap items-center justify-center gap-4">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <PieChart
          width={SIZE}
          height={SIZE}
          accessibilityLayer={false}
          role="img"
          aria-label={slices.map((s) => `${s.label} ${s.value}`).join(', ')}
        >
          <RTooltip
            isAnimationActive={false}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  rows={[
                    {
                      key: 'v',
                      name: String(payload[0].name),
                      value: Number(payload[0].value).toLocaleString(),
                    },
                  ]}
                />
              ) : null
            }
          />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            innerRadius={45}
            outerRadius={hover === null ? 69 : 71}
            paddingAngle={slices.length > 1 ? 2 : 0}
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={animate}
            onMouseEnter={(_, i) => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            {slices.map((s, i) => (
              <Cell
                key={s.label}
                fill={seriesColor(s.colorIndex ?? i, palette)}
                fillOpacity={hover === null || hover === i ? 1 : 0.45}
              />
            ))}
          </Pie>
        </PieChart>
        {/* The hole carries the total. Positioned over the ring rather than
            drawn into it so it stays crisp text and never takes pointer
            events away from the arcs. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        >
          <span className="text-[19px] font-extrabold text-text-primary">
            {(total ?? sum).toLocaleString()}
          </span>
          <span className="text-[10px] text-text-secondary">{totalLabel ?? 'total'}</span>
        </div>
      </div>

      {/* Direct labels, so no value is ever read off an angle. The minimum
          is sized for the longest label this console actually renders
          ("Body recomposition"); below it the label truncated and the panel
          silently stopped keeping the promise this component is built on.
          The row wraps the legend under the ring rather than squeezing it. */}
      <ul className="flex min-w-[min(100%,210px)] flex-1 flex-col gap-1.5">
        {slices.map((s, i) => {
          const pct = (s.value / sum) * 100
          const row = (
            <>
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: seriesColor(s.colorIndex ?? i, palette) }}
              />
              <span className="flex-1 truncate text-[12px] text-text-primary">{s.label}</span>
              <span className="text-[12px] font-semibold text-text-primary">{pct.toFixed(1)}%</span>
              <span className="w-10 text-right text-[11px] text-text-secondary">
                {s.value.toLocaleString()}
              </span>
            </>
          )
          return (
            <li key={s.label}>
              {onSelect ? (
                <Button variant="plain"
                  type="button"
                  onClick={() => onSelect(s)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  className="flex w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-background-warm"
                >
                  {row}
                </Button>
              ) : (
                <div
                  className="flex items-center gap-2 px-1 py-0.5"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  {row}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
