import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'

const plural = (n: number) => `image${n === 1 ? '' : 's'}`

/**
 * Floating bulk actions for the visible selection: delete the unused ones.
 *
 * Anything in use — by a draft or by live content — is kept, by the same
 * `canDeleteAsset` rule as a single delete. The counts shown here are a
 * preview; the screen recomputes the plan from current content at the click.
 */
export function BulkDeleteBar({
  selectedIds,
  deletableCount,
  keptCount,
  onDelete,
  onClear,
}: {
  /** Selected, visible images, in grid order. */
  selectedIds: string[]
  deletableCount: number
  keptCount: number
  onDelete: () => void
  onClear: () => void
}) {
  const count = selectedIds.length
  const signature = selectedIds.join(',')

  /** The confirm answers "delete *these*?" — any change to the selection
   * closes it. Adjusted during render, not from an effect. */
  const [confirming, setConfirming] = useState(false)
  const [confirmedFor, setConfirmedFor] = useState(signature)
  if (confirmedFor !== signature) {
    setConfirmedFor(signature)
    setConfirming(false)
  }
  const asking = confirming && deletableCount > 0

  /** Focus onto the question when it opens (never onto the destructive
   * button), back to Delete after Cancel. DOM focus only. */
  const messageRef = useRef<HTMLParagraphElement | null>(null)
  const regionRef = useRef<HTMLDivElement | null>(null)
  const returnFocus = useRef(false)
  useEffect(() => {
    if (asking) messageRef.current?.focus()
    else if (returnFocus.current) {
      returnFocus.current = false
      regionRef.current?.querySelector<HTMLButtonElement>('[data-bulk-delete]')?.focus()
    }
  }, [asking])

  const kept = keptCount > 0 ? ` ${keptCount} in use will be kept.` : ''

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label="Bulk actions"
      className="fixed inset-x-0 bottom-4 z-30 mx-auto w-[min(640px,calc(100%-2rem))] rounded-xl border border-border-default bg-surface-card px-4 py-3 shadow-raised"
    >
      {asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <p
            ref={messageRef}
            tabIndex={-1}
            className="mr-auto min-w-0 rounded-md text-[13px] font-semibold text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            Delete {deletableCount} {plural(deletableCount)} permanently?{kept}
          </p>
          <Button variant="danger" size="sm" onClick={onDelete}>
            Delete {deletableCount}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              returnFocus.current = true
              setConfirming(false)
            }}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-[13px] font-semibold tabular-nums text-text-primary">
            {count} selected{keptCount > 0 ? ` · ${keptCount} in use will be kept` : ''}
          </p>
          <Button
            data-bulk-delete
            variant="danger"
            size="sm"
            icon="remove"
            disabled={deletableCount === 0}
            onClick={() => setConfirming(true)}
          >
            Delete {deletableCount} unused
          </Button>
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        </div>
      )}
    </div>
  )
}
