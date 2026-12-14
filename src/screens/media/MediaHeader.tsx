import { LiveMessage, Button } from '@/components/ui'
import type { RefObject } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'

import { AppIcons } from '@/theme/icons'

/**
 * Title and the two actions. Nothing else.
 *
 * It used to carry four count chips and a sentence about sort order and
 * storage above the controls, so the first thing on the page was a wall of
 * numbers before a single image. The counts now live where they act — beside
 * the search, and as the numbers on the filter options — and the storage
 * disclosure is a footnote under the grid, still plain text rather than a
 * tooltip.
 */
export function MediaHeader({
  canSelect,
  selectMode,
  headingRef,
  onUpload,
  onToggleSelect,
}: {
  /** Focus lands here when what had it is gone and there is no notice. */
  headingRef: RefObject<HTMLHeadingElement | null>
  /** Admin, with a grid to select from. */
  canSelect: boolean
  selectMode: boolean
  onUpload: () => void
  onToggleSelect: () => void
}) {
  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div><h1
        ref={headingRef}
        tabIndex={-1}
        className="rounded-md text-[32px] font-medium leading-tight tracking-[-0.045em] text-brand-navy outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        Studio
      </h1>
      <p className="mt-1 text-[13px] text-text-secondary">Find, review and reuse your saved images.</p></div>
      <div className="flex flex-wrap items-center gap-2">
        {canSelect && (
          <Button variant="ghost" aria-pressed={selectMode} onClick={onToggleSelect}>
            {selectMode ? 'Done' : 'Select'}
          </Button>
        )}
        <Button variant="primary" icon="import" onClick={onUpload}>
          Upload
        </Button>
      </div>
    </header>
  )
}

/** Says what a delete just did. Local state, dismissible. */
export function MediaNotice({
  message,
  noticeRef,
  onDismiss,
}: {
  message: string
  noticeRef: RefObject<HTMLDivElement | null>
  onDismiss: () => void
}) {
  return (
    <LiveMessage as="div"
      ref={noticeRef}
      role="status"
      tabIndex={-1}
      className="mb-4 flex items-start gap-2 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <HugeiconsIcon icon={AppIcons.done} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0 text-text-secondary" />
      <p className="min-w-0 flex-1">{message}</p>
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
