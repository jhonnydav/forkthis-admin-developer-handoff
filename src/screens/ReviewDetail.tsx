import { useStudioReviews } from '@/state/studioReviews'
import { publishBlockers } from '@/lib/publishReadiness'
import { LiveMessage, Segmented } from '@/components/ui'
import { Button } from "@/components/ui/Button"
import { useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  useContentItems, dispatchContent, MissingReasonError, IllegalTransitionError,
} from '@/state/contentStore'
import { useRole } from '@/state/session'
import { useSettings } from '@/state/settingsStore'
import { useAssets } from '@/state/assetStore'

import { ContentCardPreview } from '@/components/ContentCardPreview'
import { AppIcons } from '@/theme/icons'
import { titleFor } from '@/lib/contentDisplay'
import { nextAfterDecision, queuePosition } from '@/lib/reviewQueue'
import type { ContentItem } from '@/models/content'
import { REJECT_BUTTON_ID, ReviewHeader } from '@/screens/review/ReviewHeader'
import { ReviewRail } from '@/screens/review/ReviewRail'
import { ReviewSections } from '@/screens/review/ReviewSections'
import { REASON_REQUIRED, RejectPanel } from '@/screens/review/RejectPanel'
import { decisionNotice, type DecisionState } from '@/screens/review/decisionNotice'
import { reviewSectionsFor } from '@/screens/review/sections'

/** §7 A-08. Two actions only: approve, or reject with a required reason.
 * Approve moves to `approved` — publish stays a separate deliberate action
 * so approving never accidentally goes live. Editors reach this page
 * (read-only per §7) but the buttons themselves are absent for them, not
 * disabled (FR-45).
 *
 * After a decision the reviewer goes straight to the next item in the queue,
 * with a note saying what just happened. */
export function ReviewDetail() {
  const { id } = useParams<{ id: string }>()
  const items = useContentItems()
  const item = items.find((i) => i.id === id)
  if (!item) return <Navigate to="/review" replace />
  // Keyed, so an open reject panel, a half-typed reason or the preview toggle
  // never carry over to the next item.
  return <ReviewScreen key={item.id} item={item} items={items} />
}

function ReviewScreen({ item, items }: { item: ContentItem; items: ContentItem[] }) {
  const assets = useAssets()
  const reviews = useStudioReviews()
  const role = useRole()
  const settings = useSettings()
  const navigate = useNavigate()
  const location = useLocation()
  const [rejectOpen, setRejectOpen] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const title = titleFor(item)
  const canDecide = role === 'admin' && item.status === 'in_review'
  // `items` is the whole store; only re-sort when it or this item changes.
  const position = useMemo(() => queuePosition(items, item.id), [items, item.id])
  const missing = publishBlockers(item, settings.requiredForPublish, reviews, assets)
  const sections = reviewSectionsFor(item, assets, missing)
  // Derived from router state on every render — no copy, no effect. Cleared
  // by replacing the history entry, so it is shown once.
  const notice = decisionNotice(location.state)

  /** Where to go once this item is decided. `next` is worked out before the
   * dispatch, while this item still holds its place in the order. */
  const moveOn = (next: string | null, state: DecisionState) => {
    if (next) navigate(`/review/${next}`, { state })
    else navigate('/review', { state: { ...state, caughtUp: true } })
  }

  const approve = () => {
    const next = nextAfterDecision(items, item.id)
    try {
      dispatchContent({ type: 'approve', id: item.id })
    } catch (e) {
      // e.g. a second tab already moved this item off in_review — carry on
      // to the next item instead of crashing on a stale click.
      if (e instanceof IllegalTransitionError) return moveOn(next, { movedOn: true, title })
      throw e
    }
    moveOn(next, { decided: { action: 'approved', title } })
  }

  /** Returns the error to show in the panel, or `null` once sent back. */
  const reject = (reason: string): string | null => {
    const next = nextAfterDecision(items, item.id)
    try {
      dispatchContent({ type: 'reject', id: item.id, reason })
    } catch (e) {
      if (e instanceof MissingReasonError) return REASON_REQUIRED
      if (e instanceof IllegalTransitionError) {
        moveOn(next, { movedOn: true, title })
        return null
      }
      throw e
    }
    moveOn(next, { decided: { action: 'sent back', title } })
    return null
  }

  const closeReject = () => {
    setRejectOpen(false)
    document.getElementById(REJECT_BUTTON_ID)?.focus()
  }

  return (
    <div>
      <ReviewHeader
        item={item}
        title={title}
        role={role}
        position={position}
        canDecide={canDecide}
        rejectOpen={rejectOpen}
        onApprove={approve}
        onToggleReject={() => setRejectOpen((o) => !o)}
        onGo={(to) => navigate(`/review/${to}`)}
      >
        {canDecide && rejectOpen && (
          <RejectPanel author={item.author} kind={item.kind} onSubmit={reject} onClose={closeReject} />
        )}
      </ReviewHeader>

      {notice && (
        <LiveMessage as="div"
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary"
        >
          <HugeiconsIcon icon={AppIcons.done} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0 text-text-secondary" />
          <p className="min-w-0 flex-1">{notice}</p>
          <Button variant="plain"
            type="button"
            aria-label="Dismiss"
            onClick={() => navigate(location.pathname, { replace: true, state: null })}
            className="shrink-0 rounded-md p-0.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
          >
            <HugeiconsIcon icon={AppIcons.close} size={14} strokeWidth={1.8} aria-hidden />
          </Button>
        </LiveMessage>
      )}

      {missing.length > 0 && (
        <LiveMessage as="div" role="status" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-status-review-fill px-4 py-3 text-[13px] text-status-review-text">
          <HugeiconsIcon icon={AppIcons.alert} size={18} strokeWidth={1.8} aria-hidden />
          <span className="flex-1">{missing.length} {missing.length === 1 ? 'field is' : 'fields are'} still needed before publishing.</span>
          <a href="#section-checks" className="font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-focus">See checks</a>
        </LiveMessage>
      )}

      <div className="mt-6 xl:hidden">
        <Segmented
          label="View"
          value={showPreview ? 'preview' : 'details'}
          onChange={(v) => setShowPreview(v === 'preview')}
          options={[
            { value: 'details', label: 'Details' },
            { value: 'preview', label: 'Preview' },
          ]}
        />
      </div>

      <div className="mt-4 grid gap-6 xl:mt-6 xl:grid-cols-[180px_minmax(0,1fr)_360px]">
        <ReviewRail sections={sections} />

        <div className={showPreview ? 'hidden min-w-0 max-w-[760px] flex-col gap-4 xl:flex' : 'flex min-w-0 max-w-[760px] flex-col gap-4'}>
          <ReviewSections item={item} assets={assets} missing={missing} sections={sections} />
        </div>

        <aside className={showPreview ? '' : 'hidden xl:block'}>
          <div className="xl:sticky xl:top-[calc(var(--editor-header-h,64px)+1rem)]">
            <p className="mb-2 text-[12px] font-semibold text-text-secondary">As people see it in the app</p>
            <ContentCardPreview item={item} />
            <div className="mt-3 rounded-xl bg-surface-card p-4 shadow-raised">
              <p className="text-[13px] font-semibold text-text-primary">Before you decide</p>
              <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">{missing.length ? `${missing.length} ${missing.length === 1 ? 'field is' : 'fields are'} still needed before publishing.` : 'Required publishing fields are present.'} Check the image and details before approving.</p>
              <a href="#section-checks" className="mt-2 inline-flex text-[12px] font-semibold text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">See review checks →</a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
