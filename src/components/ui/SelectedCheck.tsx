import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'

/** The ✓ on a selected chip, segment or tab: color alone never carries
 * the state. Hidden from assistive tech — the control's
 * own aria-pressed / aria-checked / aria-current already says it. */
export function SelectedCheck({ size = 13 }: { size?: number }) {
  return (
    <span aria-hidden="true" data-selected-check="" className="inline-flex shrink-0 text-on-selected">
      <HugeiconsIcon icon={AppIcons.check} size={size} strokeWidth={2.2} />
    </span>
  )
}
