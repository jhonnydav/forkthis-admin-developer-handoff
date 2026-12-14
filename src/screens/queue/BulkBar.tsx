import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'

/**
 * Floating bulk actions for the visible selection. Approving never publishes.
 *
 * When some of the selection carries attention flags, Approve asks first —
 * a bulk approve is exactly where a missing field or an uploaded image with
 * someone's logo on it slips through.
 */
export function BulkBar({
  selectedIds,
  flaggedIds,
  onApprove,
  onClear,
  onOpen,
}: {
  /** Selected, visible items, in queue order. */
  selectedIds: string[]
  /** The flagged subset of `selectedIds`, in queue order. */
  flaggedIds: string[]
  onApprove: () => void
  onClear: () => void
  onOpen: (id: string) => void
}) {
  const count = selectedIds.length
  const flagged = flaggedIds.length
  const signature = selectedIds.join(',')

  /**
   * The confirm answers "approve *these*?". Any change to the selection —
   * even back to the same set — closes it, so it only ever appears straight
   * after pressing Approve. Adjusted during render (React's pattern for state
   * derived from a prop change), not from an effect.
   */
  const [confirming, setConfirming] = useState(false)
  const [confirmedFor, setConfirmedFor] = useState(signature)
  if (confirmedFor !== signature) {
    setConfirmedFor(signature)
    setConfirming(false)
  }
  const asking = confirming && flagged > 0

  /** Focus follows the confirm: onto its message when it opens (never onto
   * "Approve anyway", so a repeated Enter cannot skip the question), and
   * back to Approve selected after Cancel. DOM focus only — no state. */
  const messageRef = useRef<HTMLParagraphElement | null>(null)
  const regionRef = useRef<HTMLDivElement | null>(null)
  const returnFocus = useRef(false)
  useEffect(() => {
    if (asking) messageRef.current?.focus()
    else if (returnFocus.current) {
      returnFocus.current = false
      regionRef.current?.querySelector<HTMLButtonElement>('[data-approve]')?.focus()
    }
  }, [asking])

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
            {flagged} of {count} {flagged === 1 ? 'has' : 'have'} flags — approve anyway?
          </p>
          <Button variant="primary" size="sm" onClick={onApprove}>
            Approve anyway
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onOpen(flaggedIds[0])}>
            Review flagged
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
          <p className="mr-auto text-[13px] font-semibold tabular-nums text-text-primary">{count} selected</p>
          <Button
            data-approve
            variant="primary"
            size="sm"
            onClick={() => (flagged > 0 ? setConfirming(true) : onApprove())}
          >
            Approve selected
          </Button>
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        </div>
      )}
    </div>
  )
}
