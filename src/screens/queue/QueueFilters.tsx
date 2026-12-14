import { useState } from 'react'
import clsx from 'clsx'
import { FilterBar } from '@/components/chart/FilterBar'
import { Badge, Button, Chip } from '@/components/ui'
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
 * Queue-specific cuts stay behind a disclosure until needed. The active
 * count remains visible so a filtered queue cannot be mistaken for the total.
 */
export function QueueFilters({
  cuts,
  counts,
  oldestFirst,
  canBulk,
  onPatch,
}: {
  cuts: Cuts
  counts: CutCounts
  oldestFirst: boolean
  canBulk: boolean
  onPatch: (next: Record<string, string | null>) => void
}) {
  const [open, setOpen] = useState(false)
  const active = activeCutCount(cuts)

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-controls={QUEUE_CUTS_ID}
          onClick={() => setOpen((o) => !o)}
        >
          Queue filters
          {active > 0 && <Badge variant="count">{active}</Badge>}
        </Button>
        <FilterBar families={['catalogue']} showRange={false} exclude={['status']} inline />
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

      <div
        id={QUEUE_CUTS_ID}
        className={clsx(
          'mt-3 flex-col gap-3 rounded-xl bg-surface-card p-4 shadow-raised md:flex-row md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2',
          open ? 'flex' : 'hidden',
        )}
      >
        <ChipGroup
          label="Age"
          options={AGE_OPTIONS}
          value={cuts.age}
          counts={counts.age}
          onPick={(v) => onPatch({ age: v })}
        />
        <ChipGroup
          label="Source"
          options={SOURCE_OPTIONS}
          value={cuts.source}
          counts={counts.source}
          onPick={(v) => onPatch({ source: v })}
        />
        <ChipGroup
          label="Image"
          options={IMAGE_OPTIONS}
          value={cuts.image}
          counts={counts.image}
          onPick={(v) => onPatch({ image: v })}
        />
        {active > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPatch({ age: null, source: null, image: null })}
            className="self-start md:self-auto"
          >
            Clear
          </Button>
        )}
      </div>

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
    <div className="flex flex-wrap items-center gap-1.5">
      <span aria-hidden className="w-14 text-[12px] font-semibold text-text-secondary md:w-auto">
        {label}
      </span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <Chip key={o.value} radio selected={value === o.value} count={counts[o.value]} onClick={() => onPick(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}
