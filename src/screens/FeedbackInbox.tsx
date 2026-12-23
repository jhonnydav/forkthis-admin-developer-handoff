import { useRef, useState } from 'react'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { PageHeader } from '@/components/chart/FilterBar'
import { Button, EmptyState, Field, Input, LiveMessage, Notice, Panel, Select } from '@/components/ui'
import { AppIcons, type IconName } from '@/theme/icons'

const categories = ['Problem', 'Idea', 'General'] as const
const platforms = ['Mobile (Flutter)', 'Web'] as const
const statuses = ['New', 'In review', 'Resolved'] as const
type Category = typeof categories[number]
type Platform = typeof platforms[number]
type Status = typeof statuses[number]
type FeedbackSample = {
  id: string
  title: string
  message: string
  category: Category
  platform: Platform
  status: Status
}

// Fictional UI examples only. These records do not represent users,
// submissions or health data, and never leave this view.
const samples: readonly FeedbackSample[] = [
  { id: 'SAMPLE-012', title: 'Filter settings are hard to find', message: 'It would help if the filter button were easier to spot when browsing a long list.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-011', title: 'Search loses my filter selection', message: 'After opening an item and returning to search, my filter choice is no longer selected.', category: 'Problem', platform: 'Web', status: 'New' },
  { id: 'SAMPLE-010', title: 'More helpful empty states', message: 'A short explanation of what to do next would make empty screens easier to understand.', category: 'Idea', platform: 'Web', status: 'New' },
  { id: 'SAMPLE-009', title: 'Button label is clipped', message: 'At a larger text size, one button label is cut off rather than wrapping.', category: 'Problem', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-008', title: 'The new navigation feels clearer', message: 'The sections are easy to distinguish and the labels make sense.', category: 'General', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-007', title: 'Back button returns to the top', message: 'Returning from a detail screen jumps to the beginning of the list.', category: 'Problem', platform: 'Web', status: 'In review' },
  { id: 'SAMPLE-006', title: 'Add a quick help shortcut', message: 'A persistent link to help would be useful when a screen is unfamiliar.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'In review' },
  { id: 'SAMPLE-005', title: 'Keyboard focus is difficult to see', message: 'The focus outline is subtle when moving through controls with the keyboard.', category: 'Problem', platform: 'Web', status: 'In review' },
  { id: 'SAMPLE-004', title: 'Keep the layout uncluttered', message: 'The simpler spacing makes it easier to scan the page.', category: 'General', platform: 'Web', status: 'In review' },
  { id: 'SAMPLE-003', title: 'Improve the loading message', message: 'A specific description while content is loading would be helpful.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'Resolved' },
  { id: 'SAMPLE-002', title: 'Search placeholder overlaps icon', message: 'The placeholder text and icon appear too close on a smaller screen.', category: 'Problem', platform: 'Mobile (Flutter)', status: 'Resolved' },
  { id: 'SAMPLE-001', title: 'A long title wraps unexpectedly', message: 'A long heading pushes a neighbouring control to the next line.', category: 'Problem', platform: 'Web', status: 'Resolved' },
]

const statusClass: Record<Status, string> = {
  New: 'bg-primary-soft text-primary',
  'In review': 'bg-accent-soft text-accent-ink',
  Resolved: 'bg-positive text-positive-ink',
}
const categoryClass: Record<Category, string> = {
  Problem: 'bg-accent-soft text-accent-ink',
  Idea: 'bg-primary-soft text-primary',
  General: 'bg-positive text-positive-ink',
}
const categoryBar: Record<Category, string> = {
  Problem: 'bg-accent',
  Idea: 'bg-primary',
  General: 'bg-positive-ink',
}
function StatusPill({ status }: { status: Status }) {
  return <span className={clsx('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold', statusClass[status])}>
    <span aria-hidden className="size-1.5 rounded-full bg-current" />
    {status}
  </span>
}
function CategoryPill({ category }: { category: Category }) {
  return <span className={clsx('inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold', categoryClass[category])}>{category}</span>
}

function MetricCard({ icon, label, value, detail, tone = 'navy' }: {
  icon: IconName; label: string; value: number; detail: string; tone?: 'navy' | 'orange' | 'teal'
}) {
  return <Panel className="min-w-0 border border-border-default" padding="sm">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[13px] font-medium text-text-secondary">{label}</span>
      <span className={clsx('flex size-8 shrink-0 items-center justify-center rounded-xl',
        tone === 'orange' ? 'bg-accent-soft text-accent-ink' : tone === 'teal' ? 'bg-positive text-positive-ink' : 'bg-primary-soft text-primary')}>
        <HugeiconsIcon icon={AppIcons[icon]} size={18} strokeWidth={1.8} aria-hidden />
      </span>
    </div>
    <div className="mt-2 text-[30px] font-semibold leading-none tabular-nums tracking-[-0.04em] text-brand-navy">{value}</div>
    <p className="mt-2 text-[12px] text-text-secondary">{detail}</p>
  </Panel>
}

export function FeedbackInbox() {
  const [items, setItems] = useState<FeedbackSample[]>(() => samples.map(item => ({ ...item })))
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [platform, setPlatform] = useState<Platform | 'All'>('All')
  const [status, setStatus] = useState<Status | 'All'>('All')
  const [selectedId, setSelectedId] = useState(samples[0].id)
  const [announcement, setAnnouncement] = useState('')
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const needle = query.trim().toLocaleLowerCase()
  const filtered = items.filter(item => (
    (category === 'All' || item.category === category)
    && (platform === 'All' || item.platform === platform)
    && (status === 'All' || item.status === status)
    && (!needle || [item.id, item.title, item.message, item.category, item.platform, item.status].some(value => value.toLocaleLowerCase().includes(needle)))
  ))
  // Keep the detail tied to the visible inbox, so changing filters does not
  // give the impression that the selected item is part of a hidden result.
  const selected = filtered.find(item => item.id === selectedId) ?? filtered[0]
  const count = (value: Status) => items.filter(item => item.status === value).length
  const clearFilters = () => {
    setQuery(''); setCategory('All'); setPlatform('All'); setStatus('All')
  }
  function resetSamples() {
    setItems(samples.map(item => ({ ...item })))
    clearFilters()
    setSelectedId(samples[0].id)
    setAnnouncement('Sample feedback restored. Nothing was sent or saved to a server.')
  }
  function selectItem(id: string) {
    setSelectedId(id)
    detailHeading.current?.focus()
  }
  function changeStatus(item: FeedbackSample, next: Status) {
    if (next === item.status) return
    setItems(current => current.map(record => record.id === item.id ? { ...record, status: next } : record))
    setAnnouncement(`Sample ${item.id} changed to ${next}. This change is only in this view.`)
  }

  return (
    <div className="min-w-0">
      <PageHeader
        title="Feedback"
        description="Find patterns in product feedback, review incoming items, and track what the team has addressed."
        actions={<Button variant="secondary" icon="vary" onClick={resetSamples}>Reset sample view</Button>}
      />
      <Notice tone="info" title="Sample feedback · live inbox not connected" className="mb-6">
        All counts and messages below are fictional examples for client review. No user feedback has been collected here; changes are local to this view.
      </Notice>

      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Sample feedback metrics">
        <MetricCard label="Sample items" value={items.length} detail="Across both platforms" icon="mail" />
        <MetricCard label="New" value={count('New')} detail="Awaiting review" icon="reviewQueue" tone="orange" />
        <MetricCard label="In review" value={count('In review')} detail="Being assessed" icon="task" />
        <MetricCard label="Resolved" value={count('Resolved')} detail="Marked addressed" icon="done" tone="teal" />
      </section>

      <section className="mb-6 grid gap-3 lg:grid-cols-[1.3fr_1fr]" aria-label="Sample breakdown">
        <Panel className="border border-border-default" padding="md">
          <h2 className="text-[15px] font-semibold text-brand-navy">Feedback by category</h2>
          <p className="mb-3 mt-0.5 text-[12px] text-text-secondary">Distribution of sample items</p>
          <div className="grid gap-2.5">
            {categories.map(value => {
              const total = items.filter(item => item.category === value).length
              return <div key={value} className="grid grid-cols-[5.25rem_1fr_1.75rem] items-center gap-3">
                <span className="text-[12px] font-medium text-text-primary">{value}</span>
                <div aria-hidden className="h-2 rounded-full bg-background-warm">
                  <div className={clsx('h-full rounded-full', categoryBar[value])} style={{ width: `${total / items.length * 100}%` }} />
                </div>
                <span className="text-right text-[12px] font-semibold tabular-nums text-primary" aria-label={`${total} sample items`}>{total}</span>
              </div>
            })}
          </div>
        </Panel>
        <Panel className="border border-border-default" padding="md">
          <h2 className="text-[15px] font-semibold text-brand-navy">Feedback by platform</h2>
          <p className="mb-3 mt-0.5 text-[12px] text-text-secondary">Mobile and web sample items</p>
          <div className="grid gap-2">
            {platforms.map(value => {
              const total = items.filter(item => item.platform === value).length
              return <div key={value} className="flex items-center justify-between rounded-xl border border-border-default px-3 py-2.5">
                <span className="text-[13px] font-medium text-text-primary">{value}</span>
                <span className="font-semibold tabular-nums text-primary">{total}</span>
              </div>
            })}
          </div>
        </Panel>
      </section>

      <section className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(310px,1fr)]" aria-label="Review sample feedback">
        <Panel as="section" padding="none" className="overflow-hidden border border-border-default">
          <div className="border-b border-border-divider p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-brand-navy">Sample inbox</h2>
              <span className="text-[12px] text-text-secondary" aria-live="polite">{filtered.length} of {items.length} examples</span>
            </div>
            <Field label="Search feedback">
              <Input type="search" placeholder="Search title, text or sample ID" value={query} onChange={event => setQuery(event.target.value)} />
            </Field>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Field label="Category filter">
                <Select value={category} onChange={event => setCategory(event.target.value as Category | 'All')}>
                  <option value="All">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}
                </Select>
              </Field>
              <Field label="Platform filter">
                <Select value={platform} onChange={event => setPlatform(event.target.value as Platform | 'All')}>
                  <option value="All">All platforms</option>{platforms.map(value => <option key={value}>{value}</option>)}
                </Select>
              </Field>
              <Field label="Status filter">
                <Select value={status} onChange={event => setStatus(event.target.value as Status | 'All')}>
                  <option value="All">All statuses</option>{statuses.map(value => <option key={value}>{value}</option>)}
                </Select>
              </Field>
            </div>
          </div>
          {filtered.length === 0 ? <EmptyState title="No matching examples" description="Try a different search or clear your filters." kind="filtered" actions={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} /> :
            <ul className="divide-y divide-border-divider" aria-label="Sample feedback list">
              {filtered.map(item => (
                <li key={item.id}>
                  <Button
                    variant="plain"
                    aria-pressed={item.id === selected?.id}
                    onClick={() => selectItem(item.id)}
                    className={clsx('group relative flex w-full min-w-0 items-start gap-3 px-4 py-3 text-left outline-none transition-colors hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus',
                      item.id === selected?.id ? 'bg-background-warm' : 'bg-surface-card')}
                  >
                    {item.id === selected?.id && <span aria-hidden className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-selected" />}
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <CategoryPill category={item.category} />
                        <span className="text-[11px] text-text-secondary">{item.platform}</span>
                      </div>
                      <span className="block text-[13px] font-semibold leading-snug text-text-primary">{item.title}</span>
                      <span className="mt-0.5 block truncate text-[12px] text-text-secondary">{item.message}</span>
                    </div>
                    <StatusPill status={item.status} />
                    <HugeiconsIcon icon={AppIcons.next} size={15} strokeWidth={1.8} className="mt-1 hidden shrink-0 text-text-secondary sm:block" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>}
        </Panel>

        <Panel as="section" padding="md" className="min-w-0 border border-border-default xl:sticky xl:top-24" aria-label="Sample feedback detail">
          {selected ? <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow">Example · {selected.id}</span>
              <StatusPill status={selected.status} />
            </div>
            <h2 ref={detailHeading} tabIndex={-1} className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-brand-navy outline-none focus-visible:ring-2 focus-visible:ring-focus">{selected.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <CategoryPill category={selected.category} />
              <span className="rounded-md border border-border-default px-2 py-0.5 text-[11px] font-medium text-text-secondary">{selected.platform}</span>
            </div>
            <h3 className="mt-5 text-[13px] font-semibold text-text-primary">Example message</h3>
            <p className="mt-2 rounded-xl border border-border-default bg-surface-card p-4 text-[13px] leading-relaxed text-text-primary">{selected.message}</p>
            <div className="mt-5 border-t border-border-divider pt-4">
              <h3 className="mb-2 text-[13px] font-semibold text-text-primary">Demo status</h3>
              <p className="mb-3 text-[12px] text-text-secondary">Try the review workflow. Changes update the sample counts, not a real inbox.</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Set demo status">
                {statuses.map(value => <Button key={value} variant={value === selected.status ? 'primary' : 'secondary'} size="sm" aria-pressed={value === selected.status} onClick={() => changeStatus(selected, value)}>{value}</Button>)}
              </div>
            </div>
          </> : <EmptyState title="Select a sample item" description="Choose an item from the sample inbox to see its details." icon="mail" />}
          <div className="mt-5 rounded-xl border border-border-default p-3 text-[12px] leading-relaxed text-text-secondary">
            <span className="font-semibold text-text-primary">Live collection is not connected.</span> The intended support address <span className="break-words font-medium text-primary">support@forkthisapp.com</span> is unverified; no messages are sent.
          </div>
          <LiveMessage className="mt-2 text-[12px] text-positive-ink">{announcement}</LiveMessage>
        </Panel>
      </section>
    </div>
  )
}
