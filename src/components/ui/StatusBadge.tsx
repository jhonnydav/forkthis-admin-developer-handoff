import clsx from 'clsx'
import { STATUS_LABEL, type ContentStatus } from '@/models/content'

const STYLE: Record<ContentStatus, { box: string; dot: string }> = {
  draft: { box: 'bg-status-draft-fill text-status-draft-text', dot: 'bg-status-draft-dot' },
  in_review: { box: 'bg-status-review-fill text-status-review-text', dot: 'bg-status-review-dot' },
  approved: { box: 'bg-status-approved-fill text-status-approved-text', dot: 'bg-status-approved-dot' },
  published: { box: 'bg-status-published-fill text-status-published-text', dot: 'bg-status-published-dot' },
  // Outlined, hollow dot: shape as well as tone separates it from draft.
  unpublished: {
    box: 'border border-border-strong bg-status-unpublished-fill text-status-unpublished-text',
    dot: 'border-[1.5px] border-status-unpublished-dot',
  },
}

export function StatusBadge({ status }: { status: ContentStatus }) {
  const s = STYLE[status]
  return (
    <span className={clsx('inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[12px] font-semibold', s.box)}>
      <span aria-hidden className={clsx('size-1.5 rounded-full', s.dot)} />
      {STATUS_LABEL[status]}
    </span>
  )
}

export function ImageStatusBadge({ stage, simulated = false, className }: { stage: 'missing' | 'flagged' | 'review' | 'approved'; simulated?: boolean; className?: string }) {
  const label = { missing: 'Needs image', flagged: 'Flagged', review: 'In review', approved: simulated ? 'Approved (preview)' : 'Approved' }[stage]
  return <span data-ui="workflow-status" data-state={stage} className={clsx('ui-workflow-status', className)}><span aria-hidden>{stage === 'approved' ? '✓' : stage === 'flagged' ? '!' : stage === 'review' ? '◷' : '○'}</span>{label}</span>
}
