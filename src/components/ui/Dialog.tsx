import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react'
import { twMerge } from 'tailwind-merge'

/** The browser owns focus containment and inert background content. */
export function Dialog({ open = true, keepMounted = false, onDismiss, className, children, ...props }: Omit<ComponentPropsWithoutRef<'dialog'>, 'open'> & { open?: boolean; keepMounted?: boolean; onDismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    if (!dialog.contains(document.activeElement)) dialog.querySelector<HTMLElement>('button:not(:disabled),input:not(:disabled),[tabindex="0"]')?.focus()
    return () => {
      if (dialog.open) {
        if (typeof dialog.close === 'function') dialog.close()
        else dialog.removeAttribute('open')
      }
      if (previous?.isConnected) previous.focus()
    }
  }, [open])
  if (!open && !keepMounted) return null
  return <dialog {...props} ref={ref} data-ui="dialog" aria-modal="true" className={twMerge('ui-dialog', className)}
    onCancel={event => { props.onCancel?.(event); if (!event.defaultPrevented) { event.preventDefault(); onDismiss() } }}>
    {children}
  </dialog>
}
