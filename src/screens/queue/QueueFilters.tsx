import { useState } from 'react'
import { FilterBar } from '@/components/chart/FilterBar'
import { Badge, Button, Chip, Dialog } from '@/components/ui'
import {
  AGE_OPTIONS,
  IMAGE_OPTIONS,
  SOURCE_OPTIONS,
  activeCutCount,
  type CutCounts,
  type Cuts,
} from '@/screens/queue/queueCuts'

const QUEUE_CUTS_ID = 'queue-cuts'

/**
 * One control band. The three queue cuts are chip groups with counts; the
 * catalogue cuts stay in the console's shared FilterBar (status excluded —
 * this screen *is* `in_review`), and order is a single toggle.
 *
 * Queue-specific cuts stay in a focused modal until needed. The active
 * count remains visible so a filtered queue cannot be mistaken for the total.
 */
export function QueueFilters({
  cuts,
  counts,
  oldestFirst,
  canBulk,
  onPatch,
  showAge=true,
}: {
  cuts: Cuts
  counts: CutCounts
  oldestFirst: boolean
  canBulk: boolean
  onPatch: (next: Record<string, string | null>) => void
  showAge?:boolean
}) {
  const [open, setOpen] = useState(false)
  const active = activeCutCount(cuts)

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon="filter"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? QUEUE_CUTS_ID : undefined}
          onClick={() => setOpen(true)}
        >
          Queue filters
          {active > 0 && <Badge variant="count">{active}</Badge>}
        </Button>
        <FilterBar families={['catalogue']} showRange={false} exclude={['status']} inline compact />
        <Button
          variant="secondary"
          size="sm"
          icon={oldestFirst ? 'up' : 'down'}
          onClick={() => onPatch({ order: oldestFirst ? 'newest' : null })}
          className="ml-auto"
        >
          {oldestFirst ? 'Oldest first' : 'Newest first'}
        </Button>
      </div>

      <Dialog
        open={open}
        id={QUEUE_CUTS_ID}
        aria-labelledby={QUEUE_CUTS_ID+'-title'}
        aria-describedby={QUEUE_CUTS_ID+'-hint'}
        onDismiss={()=>setOpen(false)}
        className="max-w-[32rem] p-0"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border-divider p-4 sm:p-5">
          <div className="min-w-0">
            <h2 id={QUEUE_CUTS_ID+'-title'} className="text-xl font-bold text-brand-navy">Queue filters</h2>
            <p id={QUEUE_CUTS_ID+'-hint'} className="mt-1 text-xs text-text-secondary">{showAge?"Narrow items by review age, source and image status.":"Narrow approved items by source and image status."} Changes apply immediately.</p>
          </div>
          <Button className="size-11 min-h-11 p-0" variant="ghost" icon="close" aria-label="Close queue filters" onClick={()=>setOpen(false)} />
        </header>
        <div className="space-y-4 p-4 sm:p-5">
          {showAge&&<ChipGroup label="Age" options={AGE_OPTIONS} value={cuts.age} counts={counts.age} onPick={(v) => onPatch({ age: v })}/>}
          <ChipGroup label="Source" options={SOURCE_OPTIONS} value={cuts.source} counts={counts.source} onPick={(v) => onPatch({ source: v })}/>
          <ChipGroup label="Image" options={IMAGE_OPTIONS} value={cuts.image} counts={counts.image} onPick={(v) => onPatch({ image: v })}/>
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-border-divider p-4 sm:p-5">
          <Button className="min-h-11" variant="ghost" disabled={active===0} onClick={() => onPatch({ ...(showAge?{age:null}:{}), source: null, image: null })}>Clear</Button>
          <Button className="min-h-11" onClick={()=>setOpen(false)}>Done{active>0?' ('+active+')':''}</Button>
        </footer>
      </Dialog>

      <p className="mt-3 hidden text-[12px] text-text-tertiary md:block">
        J/K to move · Enter to open{canBulk ? ' · X to select' : ''}
      </p>
    </div>
  )
}

function ChipGroup<V extends string>({
  label,
  options,
  value,
  counts,
  onPick,
}: {
  label: string
  options: { value: V; label: string }[]
  value: V
  counts: Record<V, number>
  onPick: (v: V) => void
}) {
  return (
    <div className="space-y-2 rounded-xl border border-border-default p-3">
      <span aria-hidden className="block text-sm font-bold text-brand-navy">
        {label}
      </span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5" onKeyDown={event=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return
        const options=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
        const index=options.indexOf(document.activeElement as HTMLButtonElement)
        if(index<0||!options.length)return
        const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(['ArrowRight','ArrowDown'].includes(event.key)?1:options.length-1))%options.length
        event.preventDefault()
        options[next]?.focus()
        options[next]?.click()
      }}>
        {options.map((o) => (
          <Chip key={o.value} radio selected={value === o.value} count={counts[o.value]} onClick={() => onPick(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}
