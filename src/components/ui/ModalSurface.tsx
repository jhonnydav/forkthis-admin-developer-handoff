import { useEffect, useImperativeHandle, useRef, type ComponentPropsWithRef } from 'react'
const surfaces: HTMLDivElement[] = []
const FOCUSABLE = 'button:not(:disabled),a[href],input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex="-1"])'

/** Existing sheets keep their layout and dismissal policy; focus stays in the top modal. */
export function ModalSurface({ ref: externalRef, ...props }: ComponentPropsWithRef<'div'>) {
  const ref = useRef<HTMLDivElement>(null)
  // Capture before React commits an autoFocus child inside the sheet.
  const returnFocus = useRef(typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null)
  useImperativeHandle(externalRef, () => ref.current!, [])
  useEffect(() => {
    const surface = ref.current
    if (!surface) return
    const previous = returnFocus.current
    const visible = (element: HTMLElement) => {
      if (element.tabIndex < 0 || element.closest('[hidden],[aria-hidden="true"],[inert]')) return false
      for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor)
        if (style.display === 'none' || style.visibility === 'hidden') return false
        if (ancestor === surface) break
      }
      return true
    }
    const controls = () => Array.from(surface.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible)
    const focusFirst = () => (controls()[0] ?? surface).focus()
    surfaces.push(surface)
    if (!surface.contains(document.activeElement)) focusFirst()
    const ownsFocus = () => surfaces.at(-1) === surface && !document.querySelector('dialog[open]')
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented || !ownsFocus()) return
      const list = controls()
      if (!list.length) { event.preventDefault(); surface.focus(); return }
      const index = list.indexOf(document.activeElement as HTMLElement)
      if ((event.shiftKey && index <= 0) || (!event.shiftKey && (index < 0 || index === list.length - 1))) {
        event.preventDefault(); (event.shiftKey ? list.at(-1) : list[0])?.focus()
      }
    }
    const onFocus = (event: FocusEvent) => {
      if (ownsFocus() && event.target instanceof Node && !surface.contains(event.target)) focusFirst()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocus)
    return () => {
      surfaces.splice(surfaces.indexOf(surface), 1)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocus)
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return <div tabIndex={-1} role="dialog" {...props} ref={ref} aria-modal="true" data-ui="modal-surface" />
}
