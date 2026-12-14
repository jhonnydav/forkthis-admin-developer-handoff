import { Button } from "@/components/ui/Button"
import { cloneElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons, type IconName } from '@/theme/icons'

/**
 * A disclosure: a trigger that shows and hides a small floating panel of
 * buttons. Deliberately not `role="dialog"` — it does not move focus, so
 * claiming dialog semantics would promise behaviour it doesn't have. The
 * trigger element gets `aria-expanded` / `aria-controls` added here.
 *
 * Escape and a click outside the anchor call `onClose`; Escape from inside
 * returns focus to the trigger. The anchor ref stays inside this component
 * so callers never read a ref during render.
 */
export function Popover({
  open,
  onClose,
  trigger,
  label,
  className,
  children,
}: {
  open: boolean
  onClose: () => void
  trigger: ReactElement<Record<string, unknown>>
  label: string
  /** Panel positioning overrides (default: right-aligned under the trigger). */
  className?: string
  children: ReactNode
}) {
  const anchor = useRef<HTMLDivElement | null>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const inside = anchor.current?.contains(document.activeElement) ?? false
      onClose()
      if (inside) anchor.current?.querySelector<HTMLElement>(`[aria-controls="${panelId}"]`)?.focus()
    }
    const onDown = (e: MouseEvent) => {
      if (anchor.current && !anchor.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open, onClose, panelId])

  return (
    <div ref={anchor} className="relative">
      {cloneElement(trigger, { 'aria-expanded': open, 'aria-controls': panelId })}
      {open && (
        // A floating layer — the one place `shadow-raised` belongs (spec §4).
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className={twMerge(
            'absolute right-0 top-full z-30 mt-1.5 w-[260px] max-w-[calc(100vw-32px)] rounded-xl border border-border-default bg-surface-card p-1.5 shadow-raised',
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem({ icon, onClick, children }: { icon?: IconName; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="plain"
      type="button"
      onClick={onClick}
      className="flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-semibold text-text-primary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
    >
      {icon && <HugeiconsIcon icon={AppIcons[icon]} size={14} strokeWidth={1.8} aria-hidden />}
      {children}
    </Button>
  )
}
