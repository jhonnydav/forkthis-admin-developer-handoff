import { LiveMessage, Button } from '@/components/ui'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'

import { AppIcons } from '@/theme/icons'

export type BacklogSummary = { waiting: number; overdue: number; aging: number; attention: number }

/**
 * Title, the backlog at a glance, and a way in.
 *
 * The summary counts every item in review, not the filtered view — it answers
 * "is the queue under control", which a filter must not change. The line
 * under it says what the view is showing, and only mentions the total when a
 * filter is hiding some of it ("2 of 3" reads very differently from "2").
 */
export function QueueHeader({
  summary,
  shown,
  oldestFirst,
  onStart,
}: {
  summary: BacklogSummary
  shown: number
  oldestFirst: boolean
  /** Absent when the view is empty. */
  onStart?: () => void
}) {
  const stats: { label: string; value: number; tone?: 'attention' }[] = [
    { label: 'waiting', value: summary.waiting },
    { label: 'overdue', value: summary.overdue, tone: 'attention' },
    { label: 'aging', value: summary.aging },
    { label: 'need attention', value: summary.attention, tone: 'attention' },
  ]
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">Review</h1>
        <p className="mt-1 text-[13px] text-text-secondary">Review each item, then approve it or send it back with a note.</p>
        <ul aria-label="Backlog" className="mt-2 flex flex-wrap gap-1.5">
          {stats.map((s) => (
            <li
              key={s.label}
              className={clsx(
                'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[12px]',
                s.value === 0
                  ? 'border-border-default bg-surface-card text-text-tertiary'
                  : s.tone === 'attention'
                    ? 'border-status-review-dot/40 bg-status-review-fill text-status-review-text'
                    : 'border-border-strong bg-surface-card text-text-secondary',
              )}
            >
              <span className="font-bold tabular-nums">{s.value}</span> {s.label}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-text-tertiary">
          Showing {shown}
          {shown !== summary.waiting ? ` of ${summary.waiting}` : ''}, {oldestFirst ? 'oldest' : 'newest'} first.
        </p>
      </div>
      {onStart && (
        <Button variant="primary" icon="next" onClick={onStart}>
          Start reviewing
        </Button>
      )}
    </header>
  )
}

/** Says what a bulk approve just did. Local state, dismissible. */
export function ApprovedNotice({ count, onDismiss }: { count: number; onDismiss: () => void }) {
  return (
    <LiveMessage as="div"
      role="status"
      className="mb-4 flex items-start gap-2 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary"
    >
      <HugeiconsIcon icon={AppIcons.done} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0 text-text-secondary" />
      <p className="min-w-0 flex-1">
        Approved {count} item{count === 1 ? '' : 's'}.
      </p>
      <Button variant="plain"
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="shrink-0 rounded-md p-0.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
      >
        <HugeiconsIcon icon={AppIcons.close} size={14} strokeWidth={1.8} aria-hidden />
      </Button>
    </LiveMessage>
  )
}
