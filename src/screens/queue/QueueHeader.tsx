import { LiveMessage, Button } from '@/components/ui'
import { HugeiconsIcon } from '@hugeicons/react'

import { AppIcons } from '@/theme/icons'

export type BacklogSummary = { waiting: number; overdue: number; aging: number; attention: number }

/**
 * Title, the backlog at a glance, and a way in.
 *
 * The summary counts every item in review, not the filtered view — it answers
 * "is the queue under control", which a filter must not change. The line
 * under it says what the view is showing, and only mentions the total when a
 * filter is hiding some of it ("2 of 3" reads very differently from "2").
 */
export function QueueHeader({
  summary,
  shown,
  oldestFirst,
  onStart,
  stage,approvedCount,onStage,
}: {
  summary: BacklogSummary
  shown: number
  oldestFirst: boolean
  /** Absent when the view is empty. */
  onStart?: () => void
  stage:"review"|"publish"
  approvedCount:number
  onStage:(stage:"review"|"publish")=>void
}) {
  const stats: { label: string; value: number; tone?: 'attention' }[] = [
    { label: 'waiting', value: summary.waiting },
    { label: 'overdue', value: summary.overdue, tone: 'attention' },
    { label: 'aging', value: summary.aging },
    { label: 'need attention', value: summary.attention, tone: 'attention' },
  ]
  return (
    <header className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.035em] text-brand-navy">Review</h1>
        {onStart&&<Button variant="primary" icon="next" onClick={onStart}>{stage==='review'?'Start reviewing':'Open publishing checks'}</Button>}
      </div>
      <p className="text-[13px] text-text-secondary">Review submitted work and confirm it is ready before publishing.</p>
      <div role="group" aria-label="Review status" className="grid grid-cols-2 gap-2 rounded-xl border border-border-default bg-surface-card p-1.5 sm:max-w-[520px]">
        {([{key:'review',label:'Ready for review',count:summary.waiting},{key:'publish',label:'Ready to publish',count:approvedCount}] as const).map(tab=>
          <Button key={tab.key} variant="plain" aria-pressed={stage===tab.key} onClick={()=>onStage(tab.key)} className={`flex min-h-11 min-w-0 items-center justify-between gap-1 rounded-lg px-2.5 text-left text-xs font-semibold sm:min-w-48 sm:px-3 sm:text-sm ${stage===tab.key?'bg-background-warm text-brand-navy ring-1 ring-border-default':'text-text-secondary hover:text-brand-navy'}`}><span className="min-w-0 whitespace-normal leading-tight">{tab.label}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${stage===tab.key?'bg-accent-soft text-accent-ink':'bg-surface-card text-text-secondary'}`}>{tab.count}</span></Button>)}
      </div>
      <div className="space-y-3">
        <p className="text-[13px] text-text-secondary">Showing {shown}{shown !== (stage==='review'?summary.waiting:approvedCount) ? ` of ${stage==='review'?summary.waiting:approvedCount}` : ''}, {oldestFirst ? 'oldest' : 'newest'} first.</p>
        {stage==='review'&&<ul aria-label="Backlog" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">{stats.map(s=><li key={s.label} className={'rounded-xl border border-border-default bg-surface-card px-4 py-3 text-xs ' + (s.tone==='attention'&&s.value>0?'text-status-review-text':'text-text-secondary')}><span className="block text-[24px] font-semibold leading-tight tabular-nums">{s.value}</span> {s.label}</li>)}</ul>}
      </div>
    </header>
  )
}

/** Says what a bulk approve just did. Local state, dismissible. */
export function ApprovedNotice({ count, onDismiss }: { count: number; onDismiss: () => void }) {
  return (
    <LiveMessage as="div"
      role="status"
      className="mb-4 flex items-start gap-2 rounded-xl border border-border-default bg-surface-card px-4 py-3 text-[13px] text-text-primary"
    >
      <HugeiconsIcon icon={AppIcons.done} size={16} strokeWidth={1.8} aria-hidden className="mt-px shrink-0 text-text-secondary" />
      <p className="min-w-0 flex-1">
        Approved {count} item{count === 1 ? '' : 's'}.
      </p>
      <Button variant="plain"
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="shrink-0 rounded-md p-0.5 text-text-secondary outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-focus"
      >
        <HugeiconsIcon icon={AppIcons.close} size={14} strokeWidth={1.8} aria-hidden />
      </Button>
    </LiveMessage>
  )
}
