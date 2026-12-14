import { waitingSince } from '@/lib/reviewQueue'
import { Input } from "@/components/ui/Field"
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppImage } from '@/components/AppImage'
import { Badge } from '@/components/ui'
import { thumbnailFor, titleFor } from '@/lib/contentDisplay'
import { needsAttention, type QueueFlag } from '@/lib/queueFlags'
import { ageDays } from '@/lib/reviewQueue'
import type { ContentItem } from '@/models/content'
import { KIND_NOUN } from '@/screens/editor/sections'
import { AppIcons } from '@/theme/icons'

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * One item waiting on review. The title is the card's only link and its
 * overlay makes the whole card clickable, so there is one tab stop per card
 * and its accessible name is just the title. The checkbox sits above the
 * overlay so selecting never opens the item.
 */
export function QueueCard({
  item,
  flags,
  canBulk,
  checked,
  onToggle,
}: {
  item: ContentItem
  flags: QueueFlag[]
  canBulk: boolean
  checked: boolean
  onToggle: () => void
}) {
  const title = titleFor(item)
  const ready = !needsAttention(flags)
  return (
    <li
      className={clsx(
        'relative grid items-start gap-x-3 gap-y-2 px-4 py-3 hover:bg-background-warm',
        canBulk
          ? 'grid-cols-[auto_auto_minmax(0,1fr)] sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]'
          : 'grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto]',
      )}
    >
      {canBulk && (
        <Input unstyled
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          aria-label={`Select ${title}`}
          className="relative z-10 mt-4 size-4 accent-control-on sm:mt-5"
        />
      )}
      {/* A thumbnail, because "is this picture a claim I am willing to
          publish?" cannot be asked of a text-only queue. */}
      <AppImage src={thumbnailFor(item) ?? ''} alt="" className="h-12 w-16 rounded-md object-cover sm:h-14 sm:w-[76px]" />

      <div className="min-w-0">
        <Link
          to={`/review/${item.id}`}
          data-queue-id={item.id}
          className="block truncate text-[15px] font-semibold leading-snug text-text-primary outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus"
        >
          {title}
        </Link>
        <p className="truncate text-[12px] text-text-tertiary">
          {capitalise(KIND_NOUN[item.kind])} · by {item.author} · {item.sourceJobId ? 'From import' : 'Hand-authored'}
        </p>
        <ul aria-label="Flags" className="mt-1.5 flex flex-wrap gap-1">
          {flags.map((f) =>
            f.tone === 'attention' ? (
              <li
                key={f.key}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-status-review-dot/40 bg-status-review-fill px-2 text-[11px] font-semibold text-status-review-text"
              >
                <HugeiconsIcon icon={AppIcons.alert} size={12} strokeWidth={1.8} aria-hidden />
                {f.label}
              </li>
            ) : (
              <li key={f.key} className="inline-flex">
                <Badge variant="neutral">{f.label}</Badge>
              </li>
            ),
          )}
          {ready && (
            <li className="inline-flex h-6 items-center gap-1 text-[12px] font-semibold text-positive-ink">
              <HugeiconsIcon icon={AppIcons.check} size={13} strokeWidth={2} aria-hidden />
              Ready to publish
            </li>
          )}
        </ul>
      </div>

      <div
        className={clsx(
          'flex items-center gap-3 sm:col-start-auto sm:flex-col sm:items-end sm:gap-2',
          canBulk ? 'col-start-3' : 'col-start-2',
        )}
      >
        <AgePill days={ageDays(waitingSince(item))} />
        {/* Decorative: the whole card is already the link. */}
        <span aria-hidden className="hidden items-center gap-1 text-[12px] font-semibold text-text-secondary sm:inline-flex">
          Review
          <HugeiconsIcon icon={AppIcons.next} size={13} strokeWidth={1.8} />
        </span>
      </div>
    </li>
  )
}

/**
 * Age reads as a graded pill rather than red-or-not.
 *
 * The queue is worked oldest-first, so the useful signal is *how* overdue —
 * a two-day-old item and a six-week-old one were previously both "not red"
 * and "red" with nothing between. Three bands map to the decision: fine,
 * getting old, overdue.
 */
function AgePill({ days }: { days: number }) {
  const band =
    days > 14
      ? { cls: 'bg-status-review-fill text-error-red', label: 'Overdue' }
      : days > 3
        ? { cls: 'bg-status-review-fill text-status-review-text', label: 'Aging' }
        : { cls: 'bg-status-draft-fill text-status-draft-text', label: 'Fresh' }
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold ${band.cls}`}
      title={`${band.label} — ${days} days in review`}
    >
      <span className="tabular-nums">{days}d</span>
      <span className="font-light">{band.label}</span>
    </span>
  )
}
