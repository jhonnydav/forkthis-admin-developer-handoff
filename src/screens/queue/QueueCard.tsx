import { waitingSince, ageDays } from '@/lib/reviewQueue'
import { Input } from '@/components/ui/Field'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppImage } from '@/components/AppImage'
import { thumbnailFor, titleFor } from '@/lib/contentDisplay'
import { needsAttention, type QueueFlag } from '@/lib/queueFlags'
import type { ContentItem } from '@/models/content'
import { KIND_NOUN } from '@/screens/editor/sections'
import { AppIcons } from '@/theme/icons'

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A compact, explicit-select row. Only the title opens the item; the target
 * area around the checkbox selects it, rather than navigating implicitly. */
export function QueueCard({item,flags,canBulk,checked,onToggle,publishBlocked,previewed,onPreview}:{
  item:ContentItem;flags:QueueFlag[];canBulk:boolean;checked:boolean;onToggle:()=>void;publishBlocked?:number;previewed?:boolean;onPreview?:()=>void
}) {
  const title=titleFor(item)
  const approved=item.status==='approved'
  const attention=needsAttention(flags)
  const days=Math.max(0,ageDays(approved?item.updatedAt:waitingSince(item)))
  return <li onMouseEnter={onPreview} onFocus={onPreview} className={clsx(
    'grid min-w-0 items-center gap-x-3 gap-y-2 px-3 py-4 transition-colors motion-reduce:transition-none sm:px-4',
    canBulk?'grid-cols-[40px_minmax(0,1fr)] md:grid-cols-[40px_minmax(0,2fr)_minmax(0,1.3fr)_6rem]':'grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_6rem]',
    checked?'bg-primary-soft':previewed?'bg-background-warm':'hover:bg-background-warm/60',
  )}>
    {canBulk&&<label className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-background-warm">
      <Input unstyled type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select ${title}`} className="size-4 accent-control-on"/>
    </label>}
    <div className="flex min-w-0 items-center gap-2.5">
      <AppImage foodArtwork={item.kind!=='restaurant'} src={thumbnailFor(item)??''} alt="" className="size-12 shrink-0 rounded-lg object-contain sm:size-14"/>
      <div className="min-w-0 flex-1">
        <Link to={`/review/${encodeURIComponent(item.id)}`} data-queue-id={item.id} className="ui-action inline-flex max-w-full items-center gap-1.5 rounded text-[15px] font-semibold leading-snug text-brand-navy underline-offset-2 hover:underline" title={title}>
          <span className="truncate">{title}</span><HugeiconsIcon icon={AppIcons.next} size={13} strokeWidth={1.8} aria-hidden className="shrink-0 text-text-secondary"/>
        </Link>
        <p className="mt-0.5 truncate text-xs text-text-secondary" title={`${capitalise(KIND_NOUN[item.kind])} · ${item.author}`}>{capitalise(KIND_NOUN[item.kind])} · {item.author}</p>
      </div>
    </div>
    <div className={clsx('min-w-0 text-xs',canBulk?'col-start-2 md:col-start-3':'md:col-start-2')}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1"><p className={clsx('flex items-center gap-1.5 font-semibold',approved&&publishBlocked ? 'text-status-review-text':!approved&&attention?'text-status-review-text':'text-brand-navy')}>
        <HugeiconsIcon icon={approved&&publishBlocked||!approved&&attention?AppIcons.alert:AppIcons.check} size={14} strokeWidth={1.8} aria-hidden className="shrink-0"/>
        {approved ? publishBlocked ? `${publishBlocked} publishing check${publishBlocked===1?'':'s'}` : 'Ready to publish' : attention ? 'Needs attention' : 'No review flags'}
      </p>
      <span className={clsx('whitespace-nowrap text-[11px] text-text-secondary md:hidden',!approved&&days>3&&'font-semibold text-status-review-text')}>{days}d {approved?'since update':days>14?'overdue':days>3?'aging':'waiting'}</span>
      </div>
      {flags.length>0&&<p className="mt-0.5 break-words leading-snug text-text-secondary">{flags.map(flag=>flag.label).join(' · ')}</p>}
      <p className="sr-only mt-0.5 text-[11px] text-text-tertiary md:not-sr-only">{item.sourceJobId?'From import':'Hand-authored'}</p>
    </div>
    <div className={clsx('hidden text-xs font-medium text-text-secondary md:block',canBulk?'md:col-start-4':'md:col-start-3')}>
      <span className={clsx('tabular-nums',!approved&&days>3&&'font-semibold text-status-review-text')}>{days}d</span>
      <span className="ml-1">{approved?'since update':days>14?'overdue':days>3?'aging':'waiting'}</span>
    </div>
  </li>
}
