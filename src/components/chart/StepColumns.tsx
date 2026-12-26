import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from 'recharts'
import { seriesColor } from '@/components/chart/primitives'
import type { FunnelStep } from '@/lib/metrics/engagement'
import { ChartContainer, EmptyBox, useChartAnimation } from '@/components/chart/kit'
import { columnPlotBounds } from '@/components/chart/columnSpacing'

export type Step = {
  label: string
  value: number
  /** Printed under the value ("84%"). */
  sub?: string
  /** The step to look at — drawn in the alert colour, and named by the
   * panel's takeaway so colour is never the only signal. */
  flag?: boolean
}

const HEIGHT = 230
type TickProps = { x?: number | string; y?: number | string; payload?: { value: string | number } }

/** Wrap a label onto at most two lines. */
function lines(text: string, per: number): string[] {
  const words = text.split(' ')
  const out: string[] = ['']
  for (const w of words) {
    const cur = out[out.length - 1]
    if ((cur + ' ' + w).trim().length <= per || out.length === 2) out[out.length - 1] = (cur + ' ' + w).trim()
    else out.push(w)
  }
  return out.map((l, i) => (i === 1 && out.length === 2 && l.length > per ? `${l.slice(0, per - 1)}…` : l))
}

/**
 * Steps left to right as columns: each is a stage, each shorter than the
 * last when people drop out. Replaces the horizontal bars the funnels used —
 * a sequence reads left to right, and a column's top is a natural place for
 * the number.
 */
export function StepColumns({ steps, format = (n) => n.toLocaleString(), palette }: { steps: Step[]; format?: (n: number) => string; palette?: readonly string[] }) {
  const animate = useChartAnimation()
  if (steps.length === 0) return <EmptyBox>Nothing to show.</EmptyBox>
  const per = steps.length > 5 ? 8 : 14

  return (
    <div role="region" aria-label="Steps chart plot" tabIndex={0} className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-focus"><div data-compact-column-plot className="mx-auto w-full" style={columnPlotBounds(steps.length, 62, 108, 8)}><ChartContainer height={HEIGHT}>
      <BarChart
        data={steps}
        margin={{ top: 36, right: 4, bottom: 0, left: 4 }}
        barCategoryGap="12%"
        accessibilityLayer={false}
        role="group"
        aria-label={steps.map((s) => `${s.label}: ${format(s.value)}${s.sub ? `, ${s.sub}` : ''}`).join('. ')}
      >
        <XAxis
          dataKey="label"
          interval={0}
          tickLine={false}
          axisLine={{ stroke: 'var(--color-border-divider)' }}
          height={40}
          tick={(raw: TickProps) => {
            const label = String(raw.payload?.value ?? '')
            const x = Number(raw.x ?? 0)
            const y = Number(raw.y ?? 0)
            return (
              <text x={x} y={y + 12} textAnchor="middle" fontSize={11} fill="var(--color-text-secondary)">
                <title>{label}</title>
                {lines(label, per).map((l, i) => (
                  <tspan key={i} x={x} dy={i === 0 ? 0 : 13}>
                    {l}
                  </tspan>
                ))}
              </text>
            )
          }}
        />
        <YAxis hide domain={[0, 'dataMax']} />
        <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={96} isAnimationActive={animate} minPointSize={3}>
          {steps.map((s) => (
            <Cell key={s.label} fill={s.flag ? 'var(--color-error-red)' : seriesColor(0, palette)} />
          ))}
          <LabelList
            dataKey="value"
            content={(raw) => {
              const p = raw as { x?: number | string; y?: number | string; width?: number | string; index?: number }
              const step = steps[p.index ?? 0]
              const cx = Number(p.x) + Number(p.width) / 2
              return (
                <text x={cx} y={Number(p.y) - 6} textAnchor="middle" fill="var(--color-text-primary)">
                  <tspan x={cx} dy={step.sub ? -13 : 0} fontSize={13} fontWeight={700}>
                    {format(step.value)}
                  </tspan>
                  {step.sub && (
                    <tspan x={cx} dy={14} fontSize={11} fill="var(--color-text-secondary)">
                      {step.sub}
                    </tspan>
                  )}
                </text>
              )
            }}
          />
        </Bar>
      </BarChart>
    </ChartContainer></div></div>
  )
}

/** A funnel as steps, the biggest single drop flagged. */
export function stepsFromFunnel(funnel: FunnelStep[]): Step[] {
  const worst = funnel.reduce<FunnelStep | null>(
    (acc, s) => (s.dropOffPct !== null && s.dropOffPct > (acc?.dropOffPct ?? -1) ? s : acc),
    null,
  )
  return funnel.map((s) => ({
    label: s.label,
    value: s.reached,
    sub: `${s.reachedPct.toFixed(0)}%`,
    flag: !!worst && worst.step === s.step && (s.dropOffPct ?? 0) >= 10,
  }))
}
