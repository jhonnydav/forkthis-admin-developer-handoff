import { isNewQaDraft } from '@/lib/parityAuthoring'
import { Checkbox } from '@/components/ui'
import { parityPublicId, parityPreviewEnabled, syncParityDecision, useParityReceipt } from '@/lib/parityCatalogue'
import { useStudioReviews } from '@/state/studioReviews'
import { publishBlockers } from '@/lib/publishReadiness'
import { Field, Input, LiveMessage, Segmented, Textarea } from '@/components/ui'
import { Button } from "@/components/ui/Button"
import { lazy, Suspense, useMemo, useState } from 'react'
const StudioApp = lazy(() => import('@/studio/StudioApp'))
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
 * Approval remains on the review detail so the reviewer can publish deliberately
 * without returning to the queue. */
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
  const receipt = useParityReceipt(parityPublicId(item) ?? item.id)
  const localFeedItem = parityPreviewEnabled() && !!parityPublicId(item) && item.kind !== 'restaurant' && (item.status === 'published' || item.status === 'unpublished')
  const assets = useAssets()
  const reviews = useStudioReviews()
  const role = useRole()
  const settings = useSettings()
  const navigate = useNavigate()
  const location = useLocation()
  const [rejectOpen, setRejectOpen] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [correcting, setCorrecting] = useState(false)

  const title = titleFor(item)
  const canDecide = role === 'admin' && item.status === 'in_review'
  // `items` is the whole store; only re-sort when it or this item changes.
  const position = useMemo(() => queuePosition(items, item.id), [items, item.id])
  const missing = publishBlockers(item, settings.requiredForPublish, reviews, assets)
  const sections = reviewSectionsFor(item, assets, missing)
  const [publishNotice, setPublishNotice] = useState(false)
  const [approvedNotice, setApprovedNotice] = useState(false)
  const [sentBackNotice, setSentBackNotice] = useState(false)
  const [nextId, setNextId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const canPublish = role === "admin" && item.status === "approved" && missing.length === 0
  const publish = () => {
    if (!canPublish) return
    try { dispatchContent({type:"publish",id:item.id}); setPublishNotice(true); setApprovedNotice(false); setActionError(null) }
    catch (e) { if (e instanceof IllegalTransitionError) setActionError('This item changed. Reload the review before publishing.'); else throw e }
  }
  const reopen = () => {
    if (role !== 'admin' || item.status !== 'approved') return
    dispatchContent({type:'reopen',id:item.id})
    setApprovedNotice(false)
    if (item.studioCardId) setCorrecting(true)
  }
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
    setNextId(next)
    setApprovedNotice(true)
    setSentBackNotice(false)
    setRejectOpen(false)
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
    setNextId(next)
    setSentBackNotice(true)
    setRejectOpen(false)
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
        canPublish={canPublish}
        onPublish={publish}
        onReopen={reopen}
        onEditDraft={item.studioCardId && !correcting ? () => setCorrecting(true) : undefined}
        onToggleReject={() => setRejectOpen((o) => !o)}
        onGo={(to) => navigate(`/review/${to}`)}
      >
        {canDecide && rejectOpen && (
          <RejectPanel author={item.author} kind={item.kind} onSubmit={reject} onClose={closeReject} />
        )}
      </ReviewHeader>

      <section aria-label="Creation and publishing workflow" className="mt-4 rounded-xl border border-border-default bg-surface-card p-3 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">{location.state?.fromCreation ? 'Submitted for review' : 'Content workflow'}</p>
        <ol className="mt-2 grid grid-cols-3 gap-2 text-[12px] sm:text-[13px]">
          {[
            { label: 'Create', done: item.status !== 'draft', current: item.status === 'draft' },
            { label: 'Review', done: item.status === 'approved' || item.status === 'published', current: item.status === 'in_review' },
            { label: 'Publish', done: item.status === 'published', current: item.status === 'approved' },
          ].map((step, index) => <li key={step.label} aria-current={step.current ? 'step' : undefined} className={`flex min-w-0 items-center gap-2 rounded-lg px-2 py-2 font-semibold ${step.current ? 'bg-status-review-fill text-status-review-text' : step.done ? 'bg-background-warm text-brand-navy' : 'text-text-secondary'}`}><span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[11px]">{step.done ? '✓' : index + 1}</span><span>{step.label}</span></li>)}
        </ol>
        <p className="mt-2 text-[12px] text-text-secondary">{item.status === 'in_review' ? 'Check the submitted fields and preview. Approve here, then publish when ready.' : item.status === 'approved' ? 'Approved. Complete any outstanding checks, then publish from this same workspace.' : item.status === 'published' ? 'Published in the local review workspace.' : 'Make corrections, then submit for a fresh review.'}</p>
      </section>
      {approvedNotice && item.status === 'approved' && <LiveMessage role="status" className="mt-3 rounded-xl border border-border-default bg-surface-card p-3 text-sm">Approved {title}. {missing.length ? 'Complete the outstanding publishing checks first.' : 'Ready to publish from this review.'}</LiveMessage>}
      {role === 'admin' && item.status === 'draft' && !item.studioCardId && item.kind !== 'restaurant' && <QuickCorrection item={item} /> }
      {sentBackNotice && item.status === 'draft' && <LiveMessage role="status" className="mt-3 rounded-xl border border-border-default bg-surface-card p-3 text-sm">Sent {title} back to its author. {item.studioCardId ? 'Open the correction workspace here, then submit it for review.' : 'Make corrections below or return to the queue.'}</LiveMessage>}
      {actionError && <LiveMessage role="alert" className="mt-3 text-sm text-status-review-text">{actionError}</LiveMessage>}
      {role === 'admin' && item.status === 'draft' && item.studioCardId && correcting ? <section aria-label="Edit submitted card" className="mt-4 min-w-0 rounded-xl border border-border-default bg-surface-card p-3 sm:p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-[15px] font-bold text-brand-navy">Correct submitted card</h2><p className="text-xs text-text-secondary">Edit the original card here. A fresh review is required before publishing.</p></div><Button variant="secondary" size="sm" onClick={() => setCorrecting(false)}>Return to Review</Button></div>
        <Suspense fallback={<LiveMessage role="status" className="p-4 text-sm text-text-secondary">Loading card editor…</LiveMessage>}><StudioApp editCardId={item.studioCardId} onExitReviewEditor={() => setCorrecting(false)} onSubmittedToReview={id => { if (id === item.id) { setCorrecting(false); setSentBackNotice(false); setApprovedNotice(false); setShowPreview(false) } }} /></Suspense>
      </section> : <>
      {(item.status === 'approved' || item.status === 'published' || (item.status === 'draft' && sentBackNotice)) && nextId && <div className="mt-3 flex justify-end"><Button variant="ghost" size="sm" onClick={() => navigate(`/review/${nextId}`)}>Review next item</Button></div>}
      {role==='admin' && item.kind!=='restaurant' && isNewQaDraft(item.id) && !item.id.startsWith('parity-') && (item.status==='in_review'||item.status==='approved') && <section className="mt-3 rounded-xl border border-border-default p-3 text-sm">
        <label className="flex items-start gap-2"><Checkbox checked={!!item.localQaProjection} onChange={event=>dispatchContent({type:'save',item:{...item,localQaProjection:event.target.checked ? {publicId:'parity-opt-'+crypto.randomUUID(),knownZeros:[]} : undefined}})}/>
        Share this synthetic dish with the local Web and mobile previews when I publish it</label>
        <p className="mt-1 text-xs text-text-secondary">Public dish fields only. Uploaded or generated private photos won’t be shared. Legacy zero values without a recorded measurement are shown as unknown.</p>
        {item.localQaProjection && (['calories','protein','carbs','fat'] as const).some(k=>item.payload[k]===0) && <fieldset className="mt-2"><legend className="text-xs font-semibold">Confirmed zero values</legend><div className="mt-1 flex flex-wrap gap-3">
          {(['calories','protein','carbs','fat'] as const).filter(k=>item.payload[k]===0).map(k=><label key={k} className="inline-flex items-center gap-1"><Checkbox checked={item.localQaProjection!.knownZeros.includes(k)} onChange={e=>{const x=item.localQaProjection!;dispatchContent({type:'save',item:{...item,localQaProjection:{...x,knownZeros:e.target.checked ? [...x.knownZeros,k] : x.knownZeros.filter(v=>v!==k)}}})}}/>{k}</label>)}</div></fieldset>}
      </section>}
      {publishNotice && <LiveMessage role="status" className="mt-3 rounded-xl border border-border-default bg-surface-card p-3 text-sm">{parityPublicId(item) ? 'Published in the local workspace. Nothing was sent to production.' : 'Published in this browser only. Nothing was sent to production.'}</LiveMessage>}
      {localFeedItem && <LiveMessage as="div" role="status" className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
        <span>{receipt === 'sending' ? 'Updating the local catalogue…' : receipt === 'failed' ? 'Couldn’t update the local catalogue. The Admin decision was saved.' : receipt === 'synced' ? (item.status === 'published' ? 'Available to the connected Web and mobile previews.' : 'Removed from the local preview catalogue.') : 'Local preview sync hasn’t been checked in this tab.'}</span>
        {role === 'admin' && (receipt === 'failed' || receipt === 'idle') && <Button variant="secondary" size="sm" onClick={()=>syncParityDecision([item],[item.id],item.status)}>{receipt === 'failed' ? 'Retry sync' : 'Sync local preview'}</Button>}
        {role === 'admin' && item.status === 'published' && receipt !== 'sending' && <Button variant="ghost" size="sm" onClick={()=>{dispatchContent({type:'unpublish',id:item.id});setPublishNotice(false)}}>Unpublish test dish</Button>}
      </LiveMessage>}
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

      <div className="mt-4 grid gap-6 xl:mt-6 xl:grid-cols-[148px_minmax(0,1fr)_minmax(270px,330px)]">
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
      </>}
    </div>
  )
}

/** Quick copy corrections on non-Studio drafts keep the review context. Studio
 * copies must be corrected in their source editor so the saved card and review
 * snapshot never diverge. No approved item can be changed here. */
function QuickCorrection({ item }: { item: Extract<ContentItem, {kind: 'recipe' | 'hack'}> }) {
  const [title, setTitle] = useState(item.payload.title)
  const [description, setDescription] = useState(item.payload.description)
  const [saved, setSaved] = useState(false)
  return <section aria-label="Quick corrections" className="mt-4 rounded-xl border border-border-default bg-surface-card p-4">
    <h2 className="font-bold text-brand-navy">Quick corrections</h2>
    <p className="mt-1 text-xs text-text-secondary">The changes will need to be reviewed again before publishing.</p>
    <form className="mt-3 grid gap-3" onSubmit={event => {
      event.preventDefault()
      if (!title.trim() || !description.trim()) return
      dispatchContent({ type:'save', item:{...item, updatedAt:new Date().toISOString(), payload:{...item.payload,title:title.trim(),description:description.trim()}} as ContentItem })
      setSaved(true)
    }}>
      <Field label="Title"><Input value={title} onChange={event => {setTitle(event.target.value); setSaved(false)}} required /></Field>
      <Field label="Description"><Textarea rows={3} value={description} onChange={event => {setDescription(event.target.value); setSaved(false)}} required /></Field>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" type="submit" disabled={!title.trim() || !description.trim()}>Save Corrections</Button><Button variant="primary" type="button" disabled={!saved} onClick={() => dispatchContent({type:'submit',id:item.id})}>Send to Review</Button></div>
    </form>
  </section>
}
