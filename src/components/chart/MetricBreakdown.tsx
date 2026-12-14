import { fmtCount, fmtPct } from '@/components/chart/primitives'

/** Exact figures stay beside proportional bars, including for keyboard and screen-reader users. */
export function MetricBreakdown({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  if (!total) return <p className="py-6 text-[13px] text-text-secondary">No {unit} in this period.</p>
  return (
    <ul className="space-y-4" aria-label={`${unit} breakdown`}>
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-medium text-text-primary">{row.label}</span>
            <span className="shrink-0 tabular-nums text-text-secondary">{fmtCount(row.value)} · {fmtPct(row.value / total * 100, 0)}</span>
          </div>
          <div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-background-warm">
            <div className="h-full rounded-full bg-control-on" style={{ width: `${row.value / total * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
