import { Input } from '@/components/ui/Field'
import { useMemo, useState } from 'react'
import type { Slice } from '@/lib/metrics/window'
import { Button } from '@/components/ui'
import { plural } from '@/lib/plain'
import { RankedCountRows } from '@/components/chart/RankedCountRows'

export function MissingSearches({ searches, onCreate }: {
  searches: Slice[]
  onCreate: (query: string) => void
}) {
  const [query, setQuery] = useState('')
  const [selectedLabel, setSelectedLabel] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return needle ? searches.filter(search => search.label.toLocaleLowerCase().includes(needle)) : searches
  }, [query, searches])
  const selected = filtered.find(search => search.label === selectedLabel) ?? filtered[0]
  if (!searches.length) return <p className="py-3 text-sm text-text-secondary">No unanswered searches recorded for this period.</p>

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2.5">
        <label className="flex-1 min-w-[10rem] sm:max-w-56">
          <span className="sr-only">Filter missing searches</span>
          <Input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Filter search terms"
            className="h-9 min-h-9 w-full px-3 text-xs" />
        </label>
      </div>

      {selected ? <>
        <div role="region" aria-label="All matching search terms" tabIndex={filtered.length>8?0:undefined} className={filtered.length>8?'max-h-80 overflow-y-auto rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-focus':undefined}>
          <RankedCountRows rows={filtered} scaleRows={searches} label="Missing searches ranked by frequency" unit={{singular:"no-result search",plural:"no-result searches"}} selected={selected.label} onSelect={row=>setSelectedLabel(row.label)}/>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background-warm p-2">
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
