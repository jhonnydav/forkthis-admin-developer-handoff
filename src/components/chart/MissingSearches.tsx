import { Input } from '@/components/ui/Field'
import { useMemo, useState } from 'react'
import type { Slice } from '@/lib/metrics/window'
import { Button } from '@/components/ui'
import { plural } from '@/lib/plain'
import { CountColumns } from '@/components/chart/CountColumns'

export function MissingSearches({ searches, onCreate, onExplore }: {
  searches: Slice[]
  onCreate: (query: string) => void
  onExplore: () => void
}) {
  const [query, setQuery] = useState('')
  const [selectedLabel, setSelectedLabel] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return needle ? searches.filter(search => search.label.toLocaleLowerCase().includes(needle)) : searches
  }, [query, searches])
  const plotted = filtered.slice(0, 8)
  const selected = plotted.find(search => search.label === selectedLabel) ?? plotted[0]
  if (!searches.length) return <p className="py-3 text-sm text-text-secondary">No unanswered searches recorded for this period.</p>

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <label className="flex-1 min-w-[10rem] sm:max-w-56">
          <span className="sr-only">Filter missing searches</span>
          <Input unstyled type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter search terms"
            className="h-9 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-xs text-text-primary focus-visible:outline-2 focus-visible:outline-focus" />
        </label>
        <Button variant="secondary" size="sm" onClick={onExplore}>Explore missing searches</Button>
      </div>

      {selected ? <>
        {filtered.length > plotted.length && <p className="mb-2 text-xs text-text-secondary">Top {plotted.length} of {filtered.length} matching terms</p>}
        <CountColumns rows={plotted} scaleRows={searches} label="Missing searches ranked by frequency"
          unit={{ singular: 'no-result search', plural: 'no-result searches' }}
          selected={selected.label} onSelect={row => setSelectedLabel(row.label)} />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background-warm p-3">
          <p aria-live="polite" className="min-w-0 break-words text-xs text-text-secondary">
            <strong className="text-brand-navy">{selected.label}</strong> · {plural(selected.value, 'no-result search', 'no-result searches')}
          </p>
          <Button size="sm" onClick={() => onCreate(selected.label)} aria-label={`Create a fast hack for ${selected.label}`}>
            Create fast hack
          </Button>
        </div>
      </> : <p className="py-3 text-sm text-text-secondary">No search terms match your filter.</p>}
    </div>
  )
}
