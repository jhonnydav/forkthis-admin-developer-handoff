import { fmtCount, fmtPct } from '@/components/chart/primitives'

/** Exact figures preserve the denominator, including for keyboard and screen-reader users. */
export function MetricBreakdown({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0)
  if (!total) return <p className="py-6 text-[13px] text-text-secondary">No {unit} in this period.</p>
  return (
    <ul className="space-y-4" aria-label={`${unit} breakdown`}>
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="font-medium text-text-primary">{row.label}</span>
            <span className="shrink-0 tabular-nums text-text-secondary">{fmtCount(row.value)} / {fmtCount(total)} · {fmtPct(row.value / total * 100, 0)}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
