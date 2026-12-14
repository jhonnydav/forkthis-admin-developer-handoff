import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { AnimatedFigure } from '@/components/chart/AnimatedFigure'
import { DeltaChip } from '@/components/chart/StatTile'
import { VERDICT_LABEL, type ReadoutQuestion, type Verdict } from '@/lib/metrics/readout'

/** A glyph beside the words, so a verdict is never carried by colour alone. */
const GLYPH: Record<Verdict, string> = { good: '✓', watch: '●', act: '!' }

const TONE: Record<Verdict, string> = {
  good: 'border-positive-ink/30 text-positive-ink',
  watch: 'border-status-review-dot/40 bg-status-review-fill text-status-review-text',
  act: 'border-error-red/40 text-error-red',
}

export function VerdictBadge({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) {
    return (
      <span className="inline-flex h-6 items-center rounded-full border border-border-default px-2 text-[11px] font-semibold text-text-tertiary">
        Not enough data
      </span>
    )
  }
  return (
    <span
      className={clsx(
        'inline-flex h-6 animate-pop items-center gap-1 rounded-full border px-2 text-[11px] font-semibold',
        TONE[verdict],
      )}
    >
      <span aria-hidden>{GLYPH[verdict]}</span>
      {VERDICT_LABEL[verdict]}
    </span>
  )
}

/**
 * One question from the pilot read-out.
 *
 * The question is the heading and the figure answers it directly beneath —
 * the reader should not have to work out what a number is *for*. The target
 * the verdict was judged against sits on the card, because a verdict without
 * its threshold is an opinion presented as a measurement.
 */
export function ReadoutCard({
  q,
  index = 0,
  className,
}: {
  q: ReadoutQuestion
  index?: number
  className?: string
}) {
  return (
    <section
      aria-label={q.question}
      style={{ animationDelay: `${index * 70}ms` }}
      className={clsx(
        className,
        'group/card flex animate-fade-up flex-col rounded-2xl bg-surface-card p-5 shadow-raised transition-transform duration-200 hover:-translate-y-0.5',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[14px] font-bold leading-snug text-text-primary">{q.question}</h2>
        <VerdictBadge verdict={q.verdict} />
      </div>

      <p className="mt-4">
        <AnimatedFigure
          text={q.value}
          className="text-[40px] font-extrabold leading-none tracking-[-0.03em] text-brand-navy tabular-nums"
        />
      </p>
      <p className="mt-1.5 text-[13px] text-text-secondary">{q.valueLabel}</p>
      {q.delta !== null && (
        <div className="mt-2 text-[12px]">
          <DeltaChip delta={q.delta} label="vs previous" />
        </div>
      )}

      <p className="mt-4 border-t border-border-divider pt-3 text-[12px] leading-relaxed text-text-secondary">
        {q.detail}
      </p>
      <p className="mt-1 text-[11px] text-text-tertiary">{q.target}</p>

      <Link
        to={q.href}
        className="mt-3 inline-flex w-fit items-center gap-1 rounded-md text-[12px] font-semibold text-text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
      >
        {q.linkLabel}
        <span aria-hidden className="transition-transform duration-200 group-hover/card:translate-x-1">
          →
        </span>
      </Link>
    </section>
  )
}
