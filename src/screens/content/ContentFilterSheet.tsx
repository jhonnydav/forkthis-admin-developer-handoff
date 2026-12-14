import { useId, useMemo, useState } from 'react'
import { Button, Chip, Field, Input, SideSheet } from '@/components/ui'
import { setFilters, useFilters } from '@/state/filtersStore'
import { FILTER_LABEL, valueLabel, type FilterKey } from '@/lib/metrics/filter'
import { VIEWS, type ViewId } from '@/lib/contentViews'
import { categoryFor } from '@/lib/contentDisplay'
import { mealCategoryLabels } from '@/data/seed'
import type { ContentItem } from '@/models/content'

/** The catalogue cuts this panel owns. `kind` is the tab, so it is not offered. */
const KEYS = ['status', 'category', 'author', 'diet'] as const satisfies readonly FilterKey[]

type Choice = { value: string; label: string }
type Draft = { search: string; view: ViewId } & Record<(typeof KEYS)[number], string | null>

/**
 * Search and filters in one side panel.
 *
 * Choices are staged and only applied with "Show results", so the catalogue
 * behind does not reflow on every tap and "Clear all" can be undone by closing.
 * Search text and quick view live in the address (the page reads them from
 * there); the rest are the console-wide catalogue cuts.
 */
export function ContentFilterSheet({ open, onClose, search, view, counts, items, onApply }: {
  open: boolean
  onClose: () => void
  search: string
  view: ViewId
  counts: Record<ViewId, number>
  items: ContentItem[]
  onApply: (next: { search: string; view: ViewId }) => void
}) {
  const filters = useFilters()
  const id = useId()
  const [draft, setDraft] = useState<Draft>(() => ({ search, view, status: filters.status, category: filters.category, author: filters.author, diet: filters.diet }))

  const options = useMemo((): Record<(typeof KEYS)[number], Choice[]> => {
    const uniq = (values: (string | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))].sort()
    return {
      status: uniq(items.map(item => item.status)).map(value => ({ value, label: valueLabel('status', value) })),
      category: uniq(items.map(item => categoryFor(item))).map(value => ({ value, label: mealCategoryLabels[value as keyof typeof mealCategoryLabels] ?? value })),
      author: uniq(items.map(item => item.author)).map(value => ({ value, label: value })),
      diet: uniq(items.flatMap(item => (item.kind === 'restaurant' ? [] : item.payload.filterTags ?? []))).map(value => ({ value, label: value })),
    }
  }, [items])

  const chosen = (draft.search.trim() ? 1 : 0) + (draft.view !== 'all' ? 1 : 0) + KEYS.filter(key => draft[key] !== null).length
  const clearAll = () => setDraft({ search: '', view: 'all', status: null, category: null, author: null, diet: null })
  const apply = () => {
    setFilters(Object.fromEntries(KEYS.map(key => [key, draft[key]])))
    onApply({ search: draft.search.trim(), view: draft.view })
    onClose()
  }

  return <SideSheet open={open} onClose={onClose} eyebrow="Content" title="Filters" titleId={id + '-title'} size="sm"
    footer={<><Button variant="ghost" onClick={clearAll} disabled={chosen === 0}>Clear all</Button><Button onClick={apply}>Show results{chosen ? ` (${chosen})` : ''}</Button></>}>
    <form className="cf-form" onSubmit={event => { event.preventDefault(); apply() }}>
      <Field label="Search" htmlFor={id + '-search'} hint="Title, author, category or restaurant.">
        <Input id={id + '-search'} type="search" value={draft.search} onChange={event => setDraft(previous => ({ ...previous, search: event.target.value }))} placeholder="Search your content" />
      </Field>
      <fieldset className="cf-section">
        <legend className="cf-legend">Show me{draft.view !== 'all' && <span className="cf-picked">{VIEWS.find(entry => entry.id === draft.view)?.label}</span>}</legend>
        <div role="radiogroup" aria-label="Show me" className="flex flex-wrap gap-1.5">
          {VIEWS.map(entry => <Chip key={entry.id} radio selected={draft.view === entry.id} count={counts[entry.id]} title={entry.hint} onClick={() => setDraft(previous => ({ ...previous, view: entry.id }))}>{entry.label}</Chip>)}
        </div>
      </fieldset>
      {KEYS.filter(key => options[key].length > 0).map(key => <fieldset key={key} className="cf-section">
        <legend className="cf-legend">{FILTER_LABEL[key]}{draft[key] !== null && <span className="cf-picked">{options[key].find(choice => choice.value === draft[key])?.label ?? draft[key]}</span>}</legend>
        <div role="radiogroup" aria-label={FILTER_LABEL[key]} className="flex flex-wrap gap-1.5">
          <Chip radio selected={draft[key] === null} onClick={() => setDraft(previous => ({ ...previous, [key]: null }))}>Any</Chip>
          {options[key].map(choice => <Chip key={choice.value} radio selected={draft[key] === choice.value} onClick={() => setDraft(previous => ({ ...previous, [key]: choice.value }))}><span className="first-letter:uppercase">{choice.label}</span></Chip>)}
        </div>
      </fieldset>)}
    </form>
  </SideSheet>
}
