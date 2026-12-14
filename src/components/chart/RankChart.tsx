import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts'
import { seriesColor } from '@/components/chart/primitives'
import { ChartContainer, EmptyBox, useChartAnimation } from '@/components/chart/kit'
import { StepColumns } from '@/components/chart/StepColumns'
import { topWithOther, type Slice } from '@/lib/metrics/window'

const ROW = 32
const BAR = 16
const VALUE_COL = 56

type TickProps = { x?: number | string; y?: number | string; payload?: { value: string | number } }
type ShapeProps = { x?: number; y?: number; width?: number; payload?: Slice }

const clip = (text: string, px: number) => {
  const max = Math.max(4, Math.floor(px / 6.4))
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function Bars({
  width = 0,
  height = 0,
  data,
  format,
  onSelect,
}: {
  width?: number
  height?: number
  data: Slice[]
  format: (n: number) => string
  onSelect?: (s: Slice) => void
}) {
  const animate = useChartAnimation()
  const labelW = Math.min(180, Math.round(width * 0.42))
  const track = width - labelW - VALUE_COL
  const max = Math.max(1, ...data.map((d) => d.value))

  const renderBar = (raw: unknown) => {
    const { x = 0, y = 0, width: w = 0, payload } = raw as ShapeProps
    if (!payload) return <g />
    const canSelect = !!onSelect && payload.label !== 'Other'
    const mark = (
      <>
        <rect
          x={x}
          y={y}
          width={track}
          height={BAR}
          rx={BAR / 2}
          fill="var(--color-background-warm)"
        />
        <rect
          x={x}
          y={y}
          width={payload.value > 0 ? Math.max(w, 4) : 0}
          height={BAR}
          rx={BAR / 2}
          fill={payload.label === 'Other' ? 'var(--color-text-tertiary)' : seriesColor(0)}
        />
      </>
    )
    if (!canSelect) return <g>{mark}</g>
    return (
      <g
        tabIndex={0}
        role="button"
        aria-label={`${payload.label}: ${format(payload.value)}`}
        className="cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-focus"
        onClick={() => onSelect?.(payload)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelect?.(payload)
          }
        }}
      >
        {mark}
        {/* The row, not just the bar, is the target. */}
        <rect
          x={x - labelW}
          y={y - (ROW - BAR) / 2}
          width={width}
          height={ROW}
          fill="transparent"
        />
      </g>
    )
  }

  return (
    <BarChart
      layout="vertical"
      width={width}
      height={height}
      data={data}
      margin={{ top: 0, right: VALUE_COL, bottom: 0, left: 0 }}
      barCategoryGap={ROW - BAR}
      accessibilityLayer={false}
      role="group"
      aria-label={data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}
    >
      <XAxis type="number" hide domain={[0, max]} />
      <YAxis
        type="category"
        dataKey="label"
        width={labelW}
        axisLine={false}
        tickLine={false}
        interval={0}
        tick={(raw: TickProps) => {
          const label = String(raw.payload?.value ?? '')
          return (
            <text x={0} y={Number(raw.y ?? 0) + 4} fontSize={12} fill="var(--color-text-primary)">
              <title>{label}</title>
              {clip(label, labelW - 8)}
            </text>
          )
        }}
      />
      <Bar dataKey="value" barSize={BAR} shape={renderBar} isAnimationActive={animate}>
        <LabelList
          dataKey="value"
          content={(raw) => {
            const p = raw as {
              y?: number | string
              height?: number | string
              value?: number | string
            }
            return (
              <text
                x={width}
                y={Number(p.y) + Number(p.height) / 2 + 4}
                textAnchor="end"
                fontSize={12}
                fontWeight={600}
                fill="var(--color-text-primary)"
              >
                {format(Number(p.value))}
              </text>
            )
          }}
        />
      </Bar>
    </BarChart>
  )
}

/**
 * A ranked set of named things, drawn as a bar chart.
 *
 * Short names with nothing to click (cuisines, meal types) stand up as
 * columns, which is the easiest chart there is to read. Long names — a recipe
 * title, a search someone typed — need room to be read, and anything that
 * opens something needs a row to aim at, so those lie down as bars. Either
 * way: one bar per thing, the number on it, biggest first, and the long tail
 * folded into "Other".
 */
export function RankChart({
  slices,
  format = (n) => n.toLocaleString(),
  top = 8,
  onSelect,
}: {
  slices: Slice[]
  format?: (n: number) => string
  /** How many bars before the rest are folded into "Other". */
  top?: number
  onSelect?: (slice: Slice) => void
}) {
  const data = topWithOther(
    slices.filter((s) => s.value > 0),
    top,
  )
  if (data.length === 0) return <EmptyBox>Nothing to show.</EmptyBox>

  const longest = Math.max(...data.map((d) => d.label.length))
  // Columns only while every name still fits under its column.
  const fitsUnder = data.length <= 5 ? longest <= 14 : data.length <= 7 && longest <= 9
  if (!onSelect && fitsUnder) {
    return (
      <StepColumns steps={data.map((d) => ({ label: d.label, value: d.value }))} format={format} />
    )
  }
  return (
    <ChartContainer height={data.length * ROW}>
      <Bars data={data} format={format} onSelect={onSelect} />
    </ChartContainer>
  )
}
