import type { ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'
import './sideSheet.css'

/**
 * A panel that slides in from the right edge: filters, image generation and
 * anything else that should keep the page behind it in view. It is the one
 * side panel for the console, so every drawer closes, scrolls and resizes the
 * same way.
 *
 * Built on `Dialog`, so the browser keeps focus inside the panel and Escape
 * closes it. `footer` is pinned to the bottom, which keeps the primary action
 * on screen however long the content is.
 */
export function SideSheet({ open, onClose, eyebrow, title, titleId, size = 'md', keepMounted = false, footer, children }: {
  open: boolean
  onClose: () => void
  eyebrow?: string
  title: string
  titleId: string
  size?: 'sm' | 'md' | 'lg'
  /** Keep unfinished work alive while the panel is closed. */
  keepMounted?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return <Dialog open={open} keepMounted={keepMounted} onDismiss={onClose} aria-labelledby={titleId} className={'side-sheet side-sheet-' + size}>
    <header className="side-sheet-header">
      <div>{eyebrow && <p>{eyebrow}</p>}<h2 id={titleId}>{title}</h2></div>
      <Button variant="secondary" size="sm" onClick={onClose}>Close</Button>
    </header>
    <div className="side-sheet-body">{children}</div>
    {footer && <footer className="side-sheet-footer">{footer}</footer>}
  </Dialog>
}
