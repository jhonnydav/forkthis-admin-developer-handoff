import { useEffect, useState } from 'react'
import { seriesColor } from '@/components/chart/primitives'
import { useChartAnimation } from '@/components/chart/kit'

export type RingItem = {
  label: string
  /** 0–100. */
  value: number
  /** A second, quieter line under the label — a change, a count. */
  note?: string
}

const SIZE = 92
const STROKE = 8

/**
 * One ring: a segmented track and a round-capped arc that sweeps to the
 * value, the number in the middle. The look is the web app's `RadialGauge`
 * (its Track gauges and Insights tiles); the console reuses the shape so a
 * reading looks the same wherever the client sees it.
 *
 * Like the web gauge it is a `meter` — `aria-valuenow` is the reading — and
 * under reduced motion the arc is simply drawn at its value.
 */
function Ring({ item, format }: { item: RingItem; format: (n: number) => string }) {
  const animate = useChartAnimation()
  const target = Math.min(1, Math.max(0, item.value / 100))
  // Starts empty and moves on the next frame, so the CSS transition has
  // something to travel from. Reduced motion skips the trip.
  const [shown, setShown] = useState(animate ? 0 : target)
  useEffect(() => {
    if (!animate) return
    const frame = requestAnimationFrame(() => setShown(target))
    return () => cancelAnimationFrame(frame)
  }, [animate, target])
  const display = animate ? shown : target

  const r = (SIZE - STROKE - 2) / 2
  const c = 2 * Math.PI * r
  const segment = c / 30
  const color = seriesColor(0)

  return (
    <li className="flex flex-col items-center text-center">
      <div
        role="meter"
        aria-label={item.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(item.value)}
        aria-valuetext={format(item.value)}
        className="relative"
        style={{ width: SIZE, height: SIZE }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="-rotate-90">
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeOpacity={0.16}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${segment * 0.4} ${segment * 0.6}`}
          />
          {item.value > 0 && <>
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={c * (1 - display)}
              className="transition-[stroke-dashoffset] duration-[1100ms] ease-[cubic-bezier(0.43,0.13,0.23,0.96)] motion-reduce:transition-none"
            />
          </>}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[20px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-brand-navy">
          {format(item.value)}
        </span>
      </div>
      <p className="mt-2 max-w-[130px] text-[12px] font-semibold leading-snug text-text-primary">
        {item.label}
      </p>
      {item.note && (
        <p className="mt-0.5 max-w-[130px] text-[11px] leading-snug text-text-secondary">{item.note}</p>
      )}
    </li>
  )
}

/**
 * Rings for a set of percentages. The right shape when each number is its own
 * answer ("61% still active"), not a share of one whole — rings are not
 * comparable the way bars are, and they do not pretend to be: every value is
 * printed in the middle.
 */
export function RingGrid({
  items,
  format = (n) => `${Math.round(n)}%`,
}: {
  items: RingItem[]
  format?: (n: number) => string
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-default p-6 text-center text-[12px] text-text-secondary">
        Nothing to show.
      </div>
    )
  }
  return (
    <ul className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(110px,1fr))]">
      {items.map((item) => (
        <Ring key={item.label} item={item} format={format} />
      ))}
    </ul>
  )
}
