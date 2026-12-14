import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button, StatusBadge, buttonClass } from '@/components/ui'
import { KIND_LABEL, KIND_ROUTE } from '@/lib/contentDisplay'
import type { MissingField } from '@/lib/contentValidation'
import type { ContentKind, ContentStatus } from '@/models/content'
import { AppIcons } from '@/theme/icons'
import { MenuItem, Popover } from '@/screens/editor/Popover'

export type Transition = 'approve' | 'publish' | 'unpublish'

/**
 * Sticky bar: where you are, whether it is saved, what is left, and the
 * next lifecycle step. Replaces the old Back link, page title and the action
 * panel that sat below a long form.
 *
 * Below `sm` it is two rows — title, then status + actions — with the
 * readiness pill reduced to icon + count and Save shortened, so a sticky bar
 * does not eat a fifth of a phone screen. Accessible names stay full.
 */
export function EditorHeader({
  kind,
  title,
  isNew,
  dirty,
  savedJustNow,
  status,
  missing,
  canSubmit,
  canApprove,
  canPublish,
  canUnpublish,
  onSave,
  onSubmit,
  onTransition,
  onJump,
}: {
  kind: ContentKind
  title: string
  isNew: boolean
  dirty: boolean
  savedJustNow: boolean
  status: ContentStatus
  missing: MissingField[]
  canSubmit: boolean
  canApprove: boolean
  canPublish: boolean
  canUnpublish: boolean
  onSave: () => void
  onSubmit: () => void
  onTransition: (t: Transition) => void
  onJump: (key: string) => void
}) {
  const [checklistOpen, setChecklistOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const closeChecklist = useCallback(() => setChecklistOpen(false), [])
  const closeMore = useCallback(() => setMoreOpen(false), [])

  /**
   * Publishes this bar's height as `--editor-header-h` on the editor root, so
   * the section rail, the preview column and scroll margins sit just below it
   * at every breakpoint (it is two rows on a phone, one on desktop). Written
   * from the observer callback to the DOM — never React state.
   */
  const headerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = headerRef.current
    const host = el?.parentElement
    if (!el || !host) return
    // No ResizeObserver (jsdom): write nothing, so the CSS fallback (64px)
    // applies instead of an unmeasured value that can never update.
    if (typeof ResizeObserver === 'undefined') return
    const publish = () => host.style.setProperty('--editor-header-h', `${Math.round(el.getBoundingClientRect().height)}px`)
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(el)
    return () => {
      observer.disconnect()
      host.style.removeProperty('--editor-header-h')
    }
  }, [])

  const saveState = savedJustNow ? 'Saved just now' : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'Saved'

  // One primary: the next step forward. Publish and Submit are never both
  // legal from the same status.
  const primary = canPublish
    ? { label: 'Publish', run: () => onTransition('publish') }
    : canSubmit
      ? { label: 'Submit for review', run: onSubmit }
      : null
  const secondary = [
    ...(canApprove ? [{ label: 'Approve', run: () => onTransition('approve') }] : []),
    ...(canUnpublish ? [{ label: 'Unpublish', run: () => onTransition('unpublish') }] : []),
  ]
  const ready = missing.length === 0
  const pillLabel = ready ? 'Ready to publish' : `${missing.length} left to publish`

  // The window scrolls, so `top-0` is the top of the viewport. The mobile
  // shell bar is in flow and scrolls away, so there is nothing to sit under.
  // `-mt-6` pulls the bar up over <main>'s top padding so it rests flush;
  // it is in flow, so what follows (the Form | Preview toggle) starts below it.
  return (
    <header
      ref={headerRef}
      data-editor-header
      className="sticky top-0 z-20 -mx-4 -mt-6 border-b border-border-default bg-background-base/95 px-4 py-2 backdrop-blur sm:py-3 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
        <div className="flex min-w-0 items-center gap-2 sm:flex-1 sm:basis-[220px]">
          {/* The only way out other than the sidebar, which drops unsaved work. */}
          <Link
            to={`/content/${KIND_ROUTE[kind]}`}
            aria-label={`Back to ${KIND_LABEL[kind]}`}
            className={buttonClass({ variant: 'ghost', size: 'sm', className: 'w-8 px-0' })}
          >
            <HugeiconsIcon icon={AppIcons.back} size={16} strokeWidth={1.8} aria-hidden />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-medium leading-5 text-brand-navy sm:text-[17px] sm:leading-snug">{title}</h1>
            <p className="truncate text-[12px] leading-4 text-text-tertiary">
              {KIND_LABEL[kind]} ·{' '}
              <span aria-live="polite" className={clsx(dirty && !savedJustNow && 'font-semibold text-status-review-text')}>
                {saveState}
              </span>
            </p>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:flex-wrap">
          <StatusBadge status={status} />

          <Popover
            open={checklistOpen}
            onClose={closeChecklist}
            label="Missing before publishing"
            className="left-0 right-auto md:left-auto md:right-0"
            trigger={
              <Button variant="plain"
                type="button"
                aria-label={pillLabel}
                onClick={() => setChecklistOpen((o) => !o)}
                className={clsx(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border-default bg-surface-card px-2.5 text-[12px] font-semibold tabular-nums outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus',
                  ready ? 'text-positive-ink' : 'text-text-secondary',
                )}
              >
                <HugeiconsIcon icon={ready ? AppIcons.done : AppIcons.alert} size={14} strokeWidth={1.8} aria-hidden />
                {!ready && (
                  <span aria-hidden className="sm:hidden">
                    {missing.length}
                  </span>
                )}
                <span aria-hidden className="hidden sm:inline">
                  {pillLabel}
                </span>
              </Button>
            }
          >
            {ready ? (
              <p className="px-2.5 py-2 text-[13px] text-text-secondary">Everything required is filled in.</p>
            ) : (
              <>
                {/* The same list gates submit and publish, so it names both. */}
                <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold text-text-tertiary">
                  Needed before this can be submitted or published
                </p>
                {missing.map((m) => (
                  <MenuItem
                    key={m.key}
                    icon="pending"
                    onClick={() => {
                      setChecklistOpen(false)
                      onJump(m.key)
                    }}
                  >
                    {m.label}
                  </MenuItem>
                ))}
              </>
            )}
          </Popover>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0 sm:flex-wrap">
            <Button variant="secondary" size="sm" onClick={onSave} aria-label="Save draft">
              <span aria-hidden className="sm:hidden">
                Save
              </span>
              <span aria-hidden className="hidden sm:inline">
                Save draft
              </span>
            </Button>
            {primary && (
              <Button variant="primary" size="sm" onClick={primary.run}>
                {primary.label}
              </Button>
            )}
            {secondary.map((a) => (
              <Button key={a.label} variant="secondary" size="sm" onClick={a.run} className="hidden md:inline-flex">
                {a.label}
              </Button>
            ))}
            {secondary.length > 0 && (
              <div className="md:hidden">
                <Popover
                  open={moreOpen}
                  onClose={closeMore}
                  label="More actions"
                  className="w-[200px]"
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      icon="more"
                      aria-label="More actions"
                      onClick={() => setMoreOpen((o) => !o)}
                    />
                  }
                >
                  {secondary.map((a) => (
                    <MenuItem
                      key={a.label}
                      onClick={() => {
                        setMoreOpen(false)
                        a.run()
                      }}
                    >
                      {a.label}
                    </MenuItem>
                  ))}
                </Popover>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
