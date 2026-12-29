import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button, StatusBadge, buttonClass } from '@/components/ui'
import { KIND_LABEL, KIND_ROUTE } from '@/lib/contentDisplay'
import { ageDays, type QueuePosition } from '@/lib/reviewQueue'
import type { ContentItem, Role } from '@/models/content'
import { AppIcons } from '@/theme/icons'

export const REJECT_BUTTON_ID = 'review-reject-button'

/**
 * Sticky bar for a review: what this is, where it sits in the queue, and the
 * decision — always in reach however far down the item the reviewer has read.
 *
 * Below `sm` it is two rows: back, title and Edit; then status, queue
 * position and the decision.
 *
 * `children` is the reject panel. It lives inside the sticky bar so it stays
 * on screen when opened from far down the page.
 */
export function ReviewHeader({
  item,
  title,
  role,
  position,
  onEditDraft,
  onGo,
}: {
  item: ContentItem
  title: string
  role: Role | null
  position: QueuePosition | null
  onEditDraft?: () => void
  onGo: (id: string) => void
}) {
  /**
   * Publishes this bar's height as `--editor-header-h` on the screen root,
   * as the editor header does, so the rail, the preview column and scroll
   * margins sit just below it. Written from the observer to the DOM, never
   * React state.
   */
  const headerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = headerRef.current
    const host = el?.parentElement
    if (!el || !host) return
    // No ResizeObserver (jsdom): write nothing, so the CSS fallback applies.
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

  const days = ageDays(item.createdAt)

  // `data-editor-header`: the rail measures the bar by this attribute.
  return (
    <header
      ref={headerRef}
      data-editor-header
      className="sticky top-0 z-20 -mx-4 -mt-6 border-b border-border-default bg-background-base/95 px-4 py-3 backdrop-blur sm:py-4 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
        <div className="flex min-w-0 items-center gap-2 sm:flex-1 sm:basis-[260px]">
          <Link
            to={item.status==="approved"||item.status==="published"?"/review?stage=publish":"/review"}
            aria-label="Back to queue"
            className={buttonClass({ variant: 'ghost', size: 'sm', className: 'w-8 px-0 sm:w-auto sm:px-2.5' })}
          >
            <HugeiconsIcon icon={AppIcons.back} size={16} strokeWidth={1.8} aria-hidden />
            <span aria-hidden className="hidden sm:inline">
              Back to queue
            </span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold leading-5 text-brand-navy sm:text-[21px] sm:leading-snug">{title}</h1>
            <p className="truncate text-[12px] leading-4 text-text-secondary">
              {KIND_LABEL[item.kind]} · by {item.author}{item.status === 'in_review' ? ` · waiting ${days} day${days === 1 ? '' : 's'}` : ''}
            </p>
          </div>
          {role === 'admin' && item.status === 'draft' && item.studioCardId && onEditDraft && <Button variant="secondary" size="sm" onClick={onEditDraft}>Edit Card</Button>}
          {role === 'admin' && item.status === 'draft' && !item.studioCardId && (
            <Link
              to={item.studioCardId ? `/content?edit=${encodeURIComponent(item.studioCardId)}` : `/content/${KIND_ROUTE[item.kind]}/${item.id}`}
              aria-label="Edit"
              className={buttonClass({ variant: 'ghost', size: 'sm', className: 'w-8 px-0 sm:w-auto sm:px-2.5' })}
            >
              <HugeiconsIcon icon={AppIcons.reuse} size={14} strokeWidth={1.8} aria-hidden />
              <span aria-hidden className="hidden sm:inline">
                Edit
              </span>
            </Link>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <StatusBadge status={item.status} />

          {position && (
            <div role="group" aria-label="Queue position" className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="sm"
                icon="back"
                aria-label="Previous in queue"
                disabled={!position.prev}
                onClick={() => position.prev && onGo(position.prev)}
                className="w-8 px-0"
              />
              <span className="px-0.5 text-[12px] font-semibold tabular-nums text-text-secondary">
                {position.index + 1} of {position.total}
              </span>
              <Button
                variant="ghost"
                size="sm"
                icon="next"
                aria-label="Next in queue"
                disabled={!position.next}
                onClick={() => position.next && onGo(position.next)}
                className="w-8 px-0"
              />
            </div>
          )}

          {role === 'editor' && <p className="text-[12px] text-text-secondary">Read-only — approving and rejecting are admin actions.</p>}
        </div>
      </div>

    </header>
  )
}

/** Exactly one review decision bar. Approval does not publish; the separate
 * publishing action remains blocked until the shared readiness rules pass. */
export function ReviewDecisionBar({item,role,canDecide,rejectOpen,onApprove,onToggleReject,canPublish,onPublish,onReopen,missingCount,children}: {
  item:ContentItem;role:Role|null;canDecide:boolean;rejectOpen:boolean;onApprove:()=>void;onToggleReject:()=>void;canPublish:boolean;onPublish:()=>void;onReopen:()=>void;missingCount:number;children?:ReactNode
}) {
  if(role!=='admin'||(!canDecide&&item.status!=='approved'))return null
  return <section aria-label="Review decision" className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-border-default bg-surface-card px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(27,58,107,.06)] lg:-mx-8 lg:px-8">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-brand-navy">{canDecide?'Review decision':'Publishing decision'}</p>
        <p className="mt-0.5 text-xs text-text-secondary">{canDecide?'Approve the submission or send specific changes back.':missingCount?`${missingCount} publishing check${missingCount===1?'':'s'} still need attention.`:'Approved. Publish only when you are ready.'}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
        {canDecide?<><Button id={REJECT_BUTTON_ID} variant="secondary" aria-expanded={rejectOpen} onClick={onToggleReject} className="min-h-11">Request changes</Button><Button variant="primary" onClick={onApprove} className="min-h-11">Approve</Button></>:<><Button variant="secondary" onClick={onReopen} className="min-h-11">Return to Draft</Button><Button variant="primary" disabled={!canPublish} onClick={onPublish} className="min-h-11">Publish</Button></>}
      </div>
    </div>
    {children&&<div className="absolute inset-x-0 bottom-full max-h-[calc(100dvh-10rem)] overflow-y-auto px-4 pb-2 sm:left-auto sm:right-4 sm:w-[440px] sm:px-0 lg:right-8">{children}</div>}
  </section>
}
