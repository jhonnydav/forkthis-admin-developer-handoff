import { useEffect, useRef } from 'react'
import clsx from 'clsx'
import { Button } from '@/components/ui'

/**
 * Sticky bar in the editor's language: title, save state, Discard + Save.
 *
 * Below `sm` it stays one row — title and save state stacked on the left,
 * the two actions on the right — and the description line is dropped.
 */
export function SettingsHeader({
  canEdit,
  dirty,
  savedJustNow,
  onDiscard,
  onSave,
}: {
  canEdit: boolean
  dirty: boolean
  savedJustNow: boolean
  onDiscard: () => void
  onSave: () => void
}) {
  /** Publishes `--editor-header-h` on the screen root, exactly as
   * `EditorHeader` does, so the rail and scroll margins sit below the bar. */
  const headerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = headerRef.current
    const host = el?.parentElement
    if (!el || !host) return
    if (typeof ResizeObserver === 'undefined') return // jsdom: CSS fallback applies
    const publish = () => host.style.setProperty('--editor-header-h', `${Math.round(el.getBoundingClientRect().height)}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => {
      observer.disconnect()
      host.style.removeProperty('--editor-header-h')
    }
  }, [])

  const saveState = dirty ? 'Unsaved changes' : savedJustNow ? 'Saved just now' : 'Saved'

  return (
    <header
      ref={headerRef}
      // `data-editor-header` lets `useActiveSection` measure this bar too.
      data-editor-header
      className="sticky top-0 z-20 -mx-4 -mt-6 border-b border-border-default bg-background-base/95 px-4 py-2 backdrop-blur sm:py-3 lg:-mx-8 lg:px-8"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-medium leading-5 text-brand-navy sm:text-[28px] sm:leading-tight sm:tracking-[-0.03em]">
            Settings
          </h1>
          <p className="truncate text-[12px] leading-4 text-text-tertiary">
            <span className="hidden sm:inline">Publishing rules and defaults for everyone using the console.</span>
            {canEdit && (
              <>
                <span aria-hidden className="hidden sm:inline">
                  {' · '}
                </span>
                <span aria-live="polite" className={clsx(dirty && 'font-semibold text-status-review-text')}>
                  {saveState}
                </span>
              </>
            )}
          </p>
        </div>

        {canEdit && (
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onDiscard} disabled={!dirty}>
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={onSave} disabled={!dirty}>
              Save
            </Button>
          </div>
        )}
      </div>
    </header>
  )
}
