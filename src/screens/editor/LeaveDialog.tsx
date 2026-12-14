import { ModalSurface, Button } from '@/components/ui'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

/**
 * The unsaved-changes prompt shown while `useBlocker` holds a navigation.
 * Only presentation and focus live here; the three decisions (and the ref
 * handling they need) stay in the screen.
 *
 * Focus starts on "Stay here" — the choice that loses nothing — Tab cycles
 * within the three buttons, and Escape means stay.
 */
export function LeaveDialog({
  noun,
  title,
  description = 'Save them before you go, or leave them behind.',
  onStay,
  onDiscard,
  onSaveAndLeave,
}: {
  noun: string
  /** Defaults to "You have unsaved changes on this {noun}." */
  title?: string
  description?: string
  onStay: () => void
  onDiscard: () => void
  onSaveAndLeave: () => void
}) {
  const panel = useRef<HTMLDivElement | null>(null)
  /** Whatever started the navigation (a link, usually), so staying puts
   * focus back where the reader was. Captured before the dialog takes it. */
  const [returnTo] = useState(() => document.activeElement as HTMLElement | null)

  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus()
  }, [])

  const stay = () => {
    onStay()
    if (returnTo && returnTo !== document.body) returnTo.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      stay()
      return
    }
    if (e.key !== 'Tab') return
    const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    if (buttons.length === 0) return
    e.preventDefault()
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.shiftKey ? (i <= 0 ? buttons.length - 1 : i - 1) : i === buttons.length - 1 ? 0 : i + 1
    buttons[next].focus()
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-text-primary/40 px-4"
      // Keep focus inside the dialog when the scrim is clicked.
      onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}
    >
      <ModalSurface
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-desc"
        onKeyDown={onKeyDown}
        className="w-full max-w-[420px] rounded-xl border border-border-default bg-surface-card p-5 shadow-raised"
      >
        <h2 id="leave-title" className="text-[15px] font-bold text-brand-navy">
          {title ?? `You have unsaved changes on this ${noun}.`}
        </h2>
        <p id="leave-desc" className="mt-1 text-[13px] text-text-secondary">
          {description}
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={stay}>
            Stay here
          </Button>
          <Button variant="secondary" onClick={onDiscard}>
            Discard changes
          </Button>
          <Button variant="primary" onClick={onSaveAndLeave}>
            Save and leave
          </Button>
        </div>
      </ModalSurface>
    </div>
  )
}
