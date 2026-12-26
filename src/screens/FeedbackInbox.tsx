import { useEffect, useRef, useState } from 'react'
import { ConnectedFeedbackInbox } from './ConnectedFeedbackInbox'
import clsx from 'clsx'
import { HugeiconsIcon } from '@hugeicons/react'
import { PageHeader } from '@/components/chart/FilterBar'
import { Donut } from '@/components/chart/Donut'
import { ORANGE_ANALYTICS_PALETTE } from '@/components/chart/primitives'
import { Badge, Button, Dialog, EmptyState, Field, Input, LiveMessage, Panel, Select } from '@/components/ui'
import { AppIcons } from '@/theme/icons'

const categories = ['Problem', 'Idea', 'General', 'Recipes & hacks', 'Praise'] as const
const platforms = ['Mobile (Flutter)', 'Web'] as const
const statuses = ['New', 'Reviewed', 'Followed up', 'Closed'] as const
const themes = ['Layout & accessibility', 'Search & filters', 'Navigation & wayfinding', 'Loading & empty states'] as const
const periods = [
  { id: 'all', label: 'All dates', from: '2026-12-01' },
  { id: '14', label: 'Dec 11–24', from: '2026-12-11' },
  { id: '7', label: 'Dec 18–24', from: '2026-12-18' },
] as const
const sampleEnd = '2026-12-24'
const weeks = [
  { label: 'Dec 1–7', from: '2026-12-01', to: '2026-12-07' },
  { label: 'Dec 8–14', from: '2026-12-08', to: '2026-12-14' },
  { label: 'Dec 15–21', from: '2026-12-15', to: '2026-12-21' },
  { label: 'Dec 22–24', from: '2026-12-22', to: sampleEnd },
] as const
type Category = typeof categories[number]
type Platform = typeof platforms[number]
type Status = typeof statuses[number]
type Theme = typeof themes[number]
type Period = typeof periods[number]['id']
type FeedbackSample = {
  id: string
  title: string
  message: string
  category: Category
  platform: Platform
  status: Status
  theme: Theme
  followUpConsent?: boolean
  date: string
}

// Fictional UI examples only. These records do not represent users,
// submissions or health data, and never leave this view.
const samples: readonly FeedbackSample[] = [
  { id: 'SAMPLE-012', date: '2026-12-24', theme: 'Search & filters', title: 'Filter settings are hard to find', message: 'It would help if the filter button were easier to spot when browsing a long list.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-011', date: '2026-12-23', theme: 'Search & filters', title: 'Search loses my filter selection', message: 'After opening an item and returning to search, my filter choice is no longer selected.', category: 'Problem', platform: 'Web', status: 'New' },
  { id: 'SAMPLE-010', date: '2026-12-22', theme: 'Loading & empty states', title: 'More helpful empty states', message: 'A short explanation of what to do next would make empty screens easier to understand.', category: 'Idea', platform: 'Web', status: 'New' },
  { id: 'SAMPLE-009', date: '2026-12-22', theme: 'Layout & accessibility', title: 'Button label is clipped', message: 'At a larger text size, one button label is cut off rather than wrapping.', category: 'Problem', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-008', date: '2026-12-20', theme: 'Navigation & wayfinding', title: 'The new navigation feels clearer', message: 'The sections are easy to distinguish and the labels make sense.', category: 'General', platform: 'Mobile (Flutter)', status: 'New' },
  { id: 'SAMPLE-007', date: '2026-12-18', theme: 'Navigation & wayfinding', title: 'Back button returns to the top', message: 'Returning from a detail screen jumps to the beginning of the list.', category: 'Problem', platform: 'Web', status: 'Reviewed' },
  { id: 'SAMPLE-006', followUpConsent:true, date: '2026-12-16', theme: 'Navigation & wayfinding', title: 'Add a quick help shortcut', message: 'A persistent link to help would be useful when a screen is unfamiliar.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'Reviewed' },
  { id: 'SAMPLE-005', date: '2026-12-13', theme: 'Layout & accessibility', title: 'Keyboard focus is difficult to see', message: 'The focus outline is subtle when moving through controls with the keyboard.', category: 'Problem', platform: 'Web', status: 'Reviewed' },
  { id: 'SAMPLE-004', date: '2026-12-10', theme: 'Layout & accessibility', title: 'Keep the layout uncluttered', message: 'The simpler spacing makes it easier to scan the page.', category: 'General', platform: 'Web', status: 'Reviewed' },
  { id: 'SAMPLE-003', date: '2026-12-09', theme: 'Loading & empty states', title: 'Improve the loading message', message: 'A specific description while content is loading would be helpful.', category: 'Idea', platform: 'Mobile (Flutter)', status: 'Closed' },
  { id: 'SAMPLE-002', date: '2026-12-06', theme: 'Search & filters', title: 'Search placeholder overlaps icon', message: 'The placeholder text and icon appear too close on a smaller screen.', category: 'Problem', platform: 'Mobile (Flutter)', status: 'Closed' },
  { id: 'SAMPLE-001', date: '2026-12-03', theme: 'Layout & accessibility', title: 'A long title wraps unexpectedly', message: 'A long heading pushes a neighbouring control to the next line.', category: 'Problem', platform: 'Web', status: 'Closed' },
]

const statusClass: Record<Status, string> = {
  New: 'bg-primary-soft text-primary',
  'Reviewed': 'bg-accent-soft text-accent-ink',
  'Followed up':'bg-primary-soft text-primary',
  Closed: 'bg-positive text-positive-ink',
}
const categoryClass: Record<Category, string> = {
  Problem: 'bg-accent-soft text-accent-ink',
  Idea: 'bg-primary-soft text-primary',
  General: 'bg-primary-soft text-primary',
  'Recipes & hacks':'bg-accent-soft text-accent-ink', Praise:'bg-primary-soft text-primary',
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

// The sample dashboard derives every count, association, and trend from the
// same dated records as the inbox. There is no live or inferred user activity.
const workPriority: Record<Category, number> = { Problem: 0, Idea: 1, General: 2, 'Recipes & hacks':1, Praise:3 }
const statusPriority: Record<Status, number> = { New: 0, 'Reviewed': 1, 'Followed up':2, Closed: 3 }
const views = [...statuses, 'All'] as const
const actionFor: Record<Status, { next: Status; label: string; hint: string }> = {
  New: { next: 'Reviewed', label: 'Mark reviewed', hint: 'Record that someone has read this feedback.' },
  'Reviewed': { next: 'Closed', label: 'Close feedback', hint: 'Mark this example as reviewed and addressed.' },
  'Followed up': {next:'Closed', label:'Close feedback', hint:'Close this feedback after follow-up.'},
  Closed: { next: 'Reviewed', label: 'Reopen feedback', hint: 'Return this example to the review queue if it needs another look.' },
}

const formatDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

function FeedbackOverview({ items, period, onInbox, onTheme, onCategory, onPlatform }: {
  items: FeedbackSample[]
  period: Period
  onInbox: (view: Status | 'All') => void
  onTheme: (theme: Theme, category?: Category) => void
  onCategory: (category: Category) => void
  onPlatform: (platform: Platform) => void
}) {
  const newCount = items.filter(item => item.status === 'New').length
  const reviewCount = items.filter(item => item.status === 'Reviewed').length
  const followedCount=items.filter(item=>item.status==='Followed up').length
  const resolved = items.filter(item => item.status === 'Closed').length
  const themeStats = themes.map(theme => ({
    theme,
    total: items.filter(item => item.theme === theme).length,
    openProblems: items.filter(item => item.theme === theme && item.category === 'Problem' && item.status !== 'Closed').length,
    openIdeas: items.filter(item => item.theme === theme && item.category === 'Idea' && item.status !== 'Closed').length,
  }))
  const ranked = [...themeStats].sort((a,b) => b.total - a.total)
  const priority = [...themeStats].sort((a,b) => b.openProblems - a.openProblems)[0]
  const request = [...themeStats].sort((a,b) => b.openIdeas - a.openIdeas)[0]
  const periodFrom = periods.find(value=>value.id===period)?.from ?? periods[0].from
  // Excluded dates are not zeros. Intersect each week with the selected scope;
  // only true zero counts inside that intersection appear as empty bars.
  const periodStats = weeks.filter(week=>week.to >= periodFrom).map(week=>{
    const from = week.from < periodFrom ? periodFrom : week.from
    const label = from === week.from ? week.label : `${formatDate(from)}–${Number(week.to.slice(-2))}`
    return {...week,from,label,partial:from !== week.from || week.to === sampleEnd,total:items.filter(item=>item.date >= from && item.date <= week.to).length}
  })
  const volumeMax = Math.max(1, ...periodStats.map(x => x.total))
  const categoryStats = categories.map(category => ({ category, total: items.filter(item => item.category === category).length }))
  const platformStats = platforms.map(platform => ({
    platform,
    total: items.filter(item => item.platform === platform).length,
    counts: [items.filter(item=>item.platform===platform && item.category==='Problem').length, items.filter(item=>item.platform===platform && item.category==='Idea').length,items.filter(item=>item.platform===platform && item.category!=='Problem' && item.category!=='Idea').length],
  })).filter(row => row.total > 0)

  return <section aria-label="Sample feedback overview" className="space-y-4">
    <Panel as="section" padding="none" className="grid grid-cols-2 overflow-hidden border border-border-default shadow-none lg:grid-cols-5" aria-label="Sample feedback metrics">
      {([
        ['Total feedback', items.length, 'All'],
        ['New feedback', newCount, 'New'],
        ['Reviewed', reviewCount, 'Reviewed'],
        ['Followed up', followedCount, 'Followed up'],
        ['Closed', resolved, 'Closed'],
      ] as const).map(([label, total, target], index) => <Button key={label} variant="plain" onClick={() => onInbox(target)} className={clsx('group block min-w-0 px-4 py-4 text-left hover:bg-background-warm sm:px-5', index % 2 !== 0 && 'border-l border-border-divider', index > 1 && 'border-t border-border-divider sm:border-t-0 sm:border-l')}>
        <span className="flex items-center justify-between gap-1 text-[12px] font-medium text-text-secondary">{label}<HugeiconsIcon icon={AppIcons.next} size={15} strokeWidth={1.8} className="shrink-0 opacity-60" aria-hidden/></span>
        <span className={clsx('mt-2 block text-[30px] font-semibold leading-none tabular-nums tracking-[-.04em]', label === 'New feedback' && total > 0 ? 'text-accent-ink' : label === 'Closed' ? 'text-positive-ink' : 'text-brand-navy')}>{total}</span>
      </Button>)}
    </Panel>

    {!items.length ? <Panel><EmptyState title="No feedback in this scope" description="Try a wider date range or clear your filters." kind="filtered"/></Panel> : <>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Panel as="section" className="min-w-0 border border-border-default shadow-none" padding="md" aria-label="Sample feedback volume">
          <h2 className="text-[15px] font-semibold text-brand-navy">Feedback over time</h2>
          <p className="mt-1 text-[12px] text-text-secondary">Feedback received per week</p>
          <div className="mx-auto mt-5 w-full max-w-[30rem]"><div role="img" aria-label={`Sample weekly feedback: ${periodStats.map(x=>`${x.label}: ${x.total}`).join(', ')}. Partial weeks: ${periodStats.filter(x=>x.partial).map(x=>x.label).join(', ')}.`} className="relative grid h-[115px] gap-3 border-b border-border-divider sm:gap-4" style={{gridTemplateColumns:`repeat(${periodStats.length}, minmax(0,1fr))`}}>
            {periodStats.map(week => <div key={week.label} className="flex min-w-0 flex-col items-center justify-end gap-1"><span className="text-[12px] font-semibold tabular-nums text-brand-navy">{week.total}</span><div className={clsx('w-full max-w-[52px] rounded-t-lg',week.partial ? 'bg-accent/65' : 'bg-accent')} style={{ height: `${week.total / volumeMax * 92}px` }}/></div>)}
          </div>
          <div className="mt-2 grid gap-3 text-center text-[11px] leading-tight text-text-secondary sm:gap-4" style={{gridTemplateColumns:`repeat(${periodStats.length}, minmax(0,1fr))`}}>{periodStats.map(week => <span key={week.label}>{week.label}</span>)}</div></div>
          <p className="mt-3 text-[11px] text-text-secondary">{periodStats.filter(row=>row.partial).map(row=>row.label).join(' and ')} {periodStats.filter(row=>row.partial).length===1?'is a partial week':'are partial weeks'}.</p>
        </Panel>
        <Panel as="section" className="min-w-0 border border-border-default shadow-none" padding="md" aria-label="Recurring sample themes">
          <h2 className="text-[15px] font-semibold text-brand-navy">Recurring themes</h2>
          <p className="mt-1 text-[12px] text-text-secondary">Open a theme to see its messages</p>
          <table className="mt-3 w-full table-fixed text-[12px]">
            <thead className="border-b border-border-divider text-[11px] text-text-secondary"><tr><th scope="col" className="w-[66%] pb-2 text-left">Theme</th><th scope="col" className="pb-2 text-right">Examples</th></tr></thead>
            <tbody>{ranked.filter(x => x.total > 0).map(row=><tr key={row.theme} className="border-b border-border-divider last:border-0"><th scope="row" className="text-left"><Button variant="plain" aria-label={`${row.theme} ${row.total}`} onClick={()=>onTheme(row.theme)} className="block min-h-10 w-full whitespace-normal rounded-lg px-1 py-2 text-left text-[12px] font-medium text-brand-navy hover:bg-background-warm">{row.theme}</Button></th><td className="px-1 text-right tabular-nums text-brand-navy">{row.total}</td></tr>)}</tbody>
          </table>
        </Panel>
      </div>

      <Panel as="section" className="min-w-0 border border-border-default shadow-none" padding="md" aria-label="Sample action priorities">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-[15px] font-semibold text-brand-navy">What to review next</h2><Button variant="secondary" size="sm" onClick={()=>onInbox('New')}>Review queue <HugeiconsIcon icon={AppIcons.next} size={15} aria-hidden/></Button></div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Button variant="plain" disabled={!priority.openProblems} onClick={()=>onTheme(priority.theme,'Problem')} className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border-default p-3 text-left hover:bg-background-warm">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink"><HugeiconsIcon icon={AppIcons.alert} size={19} strokeWidth={1.8} aria-hidden/></span>
            <span className="min-w-0 flex-1"><span className="block text-[11px] font-medium text-text-secondary">Open problems</span><span className="mt-0.5 block text-[13px] font-semibold text-brand-navy">{priority.openProblems ? priority.theme : 'No unresolved problems'}</span><span className="mt-0.5 block text-[12px] text-text-secondary">{priority.openProblems} open {priority.openProblems===1?'problem':'problems'}</span></span>{priority.openProblems>0 && <HugeiconsIcon icon={AppIcons.next} size={17} className="shrink-0 text-text-secondary" aria-hidden/>}
          </Button>
          <Button variant="plain" disabled={!request.openIdeas} onClick={()=>onTheme(request.theme,'Idea')} className="flex w-full min-w-0 items-center gap-3 rounded-xl border border-border-default p-3 text-left hover:bg-background-warm">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"><HugeiconsIcon icon={AppIcons.generate} size={19} strokeWidth={1.8} aria-hidden/></span>
            <span className="min-w-0 flex-1"><span className="block text-[11px] font-medium text-text-secondary">Feature requests</span><span className="mt-0.5 block text-[13px] font-semibold text-brand-navy">{request.openIdeas ? request.theme : 'No open ideas'}</span><span className="mt-0.5 block text-[12px] text-text-secondary">{request.openIdeas} open {request.openIdeas===1?'idea':'ideas'}</span></span>{request.openIdeas>0 && <HugeiconsIcon icon={AppIcons.next} size={17} className="shrink-0 text-text-secondary" aria-hidden/>}
          </Button>
        </div>
      </Panel>

      <Panel as="section" aria-labelledby="feedback-breakdown-heading" padding="md" className="min-w-0 border border-border-default shadow-none">
        <h2 id="feedback-breakdown-heading" className="text-[15px] font-semibold text-brand-navy">Breakdown by category and platform</h2>
        <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="min-w-0"><h3 className="mb-2 text-[12px] font-semibold text-brand-navy">Category</h3>
            <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={categoryStats.map((row,index)=>({label:row.category,value:row.total,colorIndex:index}))} totalLabel="examples" onSelect={row=>onCategory(row.label as Category)}/>
          </div>
          <div className="min-w-0"><h3 className="mb-2 text-[12px] font-semibold text-brand-navy">Platform by category</h3>
            <table className="w-full table-fixed text-[11px]" aria-label="Sample feedback platform counts by category">
              <thead className="border-b border-border-divider text-text-secondary"><tr><th scope="col" className="w-[38%] pb-2 text-left">Platform</th><th scope="col" className="pb-2 text-right">Issues</th><th scope="col" className="pb-2 text-right">Ideas</th><th scope="col" className="pb-2 text-right">Other</th><th scope="col" className="pb-2 text-right">Total</th></tr></thead>
              <tbody>{platformStats.map(row=><tr key={row.platform} className="border-b border-border-divider last:border-0"><th scope="row" className="py-2 text-left"><Button variant="plain" onClick={()=>onPlatform(row.platform)} aria-label={`${row.platform}: ${row.total} examples, ${row.counts[0]} problems, ${row.counts[1]} ideas, ${row.counts[2]} other. View feedback`} className="min-h-10 whitespace-normal px-0 py-1 text-left text-[12px] font-semibold text-brand-navy">{row.platform === 'Mobile (Flutter)' ? 'Mobile' : row.platform}</Button></th>{row.counts.map((n,i)=><td key={categories[i]} className="text-right tabular-nums text-text-secondary">{n}</td>)}<td className="text-right font-semibold tabular-nums text-brand-navy">{row.total}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </Panel>
    </>}
  </section>
}

type FeedbackCuts = { period: Period; category: Category | 'All'; theme: Theme | 'All'; platform: Platform | 'All' }
const initialCuts: FeedbackCuts = {period:'all',category:'All',theme:'All',platform:'All'}

function FeedbackFilters({ current, onClose, onApply }: {current: FeedbackCuts; onClose: () => void; onApply: (value: FeedbackCuts) => void}) {
  const [draft,setDraft] = useState(current)
  return <Dialog aria-labelledby="feedback-filter-heading" onDismiss={onClose}>
    <div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="feedback-filter-heading" className="text-xl font-semibold text-brand-navy">Filters</h2><p className="mt-1 text-xs text-text-secondary">Choose what to include in this view.</p></div><Button variant="ghost" size="sm" icon="close" aria-label="Close filters" onClick={onClose}/></div>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Date range"><Select value={draft.period} onChange={event=>setDraft(value=>({...value,period:event.target.value as Period}))}>{periods.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</Select></Field>
      <Field label="Platform filter"><Select value={draft.platform} onChange={event=>setDraft(value=>({...value,platform:event.target.value as Platform | 'All'}))}><option value="All">All platforms</option>{platforms.map(value=><option key={value}>{value}</option>)}</Select></Field>
      <Field label="Category filter"><Select value={draft.category} onChange={event=>setDraft(value=>({...value,category:event.target.value as Category | 'All'}))}><option value="All">All categories</option>{categories.map(value=><option key={value}>{value}</option>)}</Select></Field>
      <Field label="Theme filter"><Select value={draft.theme} onChange={event=>setDraft(value=>({...value,theme:event.target.value as Theme | 'All'}))}><option value="All">All themes</option>{themes.map(value=><option key={value}>{value}</option>)}</Select></Field>
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border-divider pt-4"><Button variant="ghost" size="sm" onClick={()=>setDraft(initialCuts)}>Clear all</Button><div className="flex items-center gap-2"><Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button><Button variant="primary" size="sm" onClick={()=>onApply(draft)}>Apply</Button></div></div>
  </Dialog>
}

export function FeedbackInbox({gateway}:{gateway?:import('@/lib/feedbackContract').FeedbackGateway}={}) {
  return gateway ? <ConnectedFeedbackInbox gateway={gateway}/> : <ExampleFeedbackInbox/>
}
function ExampleFeedbackInbox() {
  const [items, setItems] = useState<FeedbackSample[]>(() => samples.map(item => ({ ...item })))
  const [mode, setMode] = useState<'overview' | 'inbox'>('overview')
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState<Period>('all')
  const [theme, setTheme] = useState<Theme | 'All'>('All')
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [platform, setPlatform] = useState<Platform | 'All'>('All')
  const [status, setStatus] = useState<Status | 'All'>('New')
  const [selectedId, setSelectedId] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const listHeading = useRef<HTMLHeadingElement>(null)
  const focusRequested = useRef(false)
  const needle = query.trim().toLocaleLowerCase()
  const scope = items.filter(item => (
    (category === 'All' || item.category === category)
    && (platform === 'All' || item.platform === platform)
    && (theme === 'All' || item.theme === theme)
    && item.date >= (periods.find(p=>p.id === period)?.from ?? periods[0].from) && item.date <= sampleEnd
    && (!needle || [item.id, item.title, item.message, item.category, item.platform, item.status, item.theme].some(value => value.toLocaleLowerCase().includes(needle)))
  ))
  const filtered = scope.filter(item => status === 'All' || item.status === status).sort((a, b) => statusPriority[a.status] - statusPriority[b.status] || workPriority[a.category] - workPriority[b.category])
  const selected = filtered.find(item => item.id === selectedId) ?? filtered[0]
  const count = (value: Status | 'All') => value === 'All' ? scope.length : scope.filter(item => item.status === value).length
  const filterCount = Number(category !== 'All') + Number(theme !== 'All') + Number(platform !== 'All') + Number(period !== 'all')
  const nextAction = selected && actionFor[selected.status]

  useEffect(() => {
    if (!focusRequested.current) return
    focusRequested.current = false
    if (detailOpen) detailHeading.current?.focus()
    else listHeading.current?.focus()
  }, [detailOpen, selected?.id])

  function clearFilters() {
    setQuery(''); setCategory('All'); setPlatform('All'); setPeriod('all'); setTheme('All'); setDetailOpen(false)
  }
  function selectQueue(view: Status | 'All') {
    setStatus(view); setSelectedId(''); setDetailOpen(false)
  }
  function resetSamples() {
    setItems(samples.map(item => ({ ...item })))
    clearFilters(); selectQueue('New'); setFiltersOpen(false); setMode('overview')
    setAnnouncement('Sample feedback restored. Nothing was sent or saved to a server.')
  }
  function openInbox(view: Status | 'All') { setMode('inbox'); selectQueue(view) }
  function drillTheme(value: Theme, categoryFilter?: Category) { setTheme(value); if (categoryFilter) setCategory(categoryFilter); openInbox('All') }
  function selectItem(id: string) {
    if (detailOpen && selected?.id === id) { detailHeading.current?.focus(); return }
    focusRequested.current = true
    setSelectedId(id); setDetailOpen(true)
  }
  function backToInbox() {
    focusRequested.current = true
    setDetailOpen(false)
  }
  function changeStatus(item: FeedbackSample, next: Status) {
    if (next === 'Followed up' && !item.followUpConsent) {
      setAnnouncement('Contact permission is not available. No status change was made.'); return
    }
    if (next === item.status) return
    setItems(current => current.map(record => record.id === item.id ? { ...record, status: next } : record))
    if (status !== 'All') backToInbox()
    setAnnouncement(`Sample ${item.id} changed to ${next}. This change is only in this view.`)
  }

  return (
    <div className="analytics-page min-w-0 space-y-5">
      <div className={clsx(detailOpen && 'hidden xl:block')}>
      <PageHeader
        title="Feedback"
        description="Understand what users are asking for and decide what to review."
      />
      </div>

      <div className={clsx('space-y-3', detailOpen && 'hidden xl:block')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Feedback sections" className="inline-flex rounded-full border border-border-default bg-surface-card p-1">
            <Button variant={mode === 'overview' ? 'primary' : 'ghost'} size="sm" icon="contentPerformance" aria-pressed={mode === 'overview'} onClick={()=>{setMode('overview');setDetailOpen(false)}}>Overview</Button>
            <Button variant={mode === 'inbox' ? 'primary' : 'ghost'} size="sm" icon="mail" aria-pressed={mode === 'inbox'} onClick={()=>openInbox('New')}>Inbox</Button>
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-[220px] sm:max-w-sm"><Input aria-label="Search feedback" type="search" placeholder="Search feedback" className="pl-9" value={query} onChange={event=>setQuery(event.target.value)} /><HugeiconsIcon icon={AppIcons.search} size={17} strokeWidth={1.8} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"/></div>
          <Select aria-label="Date range" className="min-w-0 w-auto" value={period} onChange={event=>setPeriod(event.target.value as Period)}>{periods.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</Select>
          <Button variant="secondary" size="md" className="min-h-11" icon="filter" aria-haspopup="dialog" onClick={()=>setFiltersOpen(true)}>Filters{filterCount > 0 && <Badge variant="count">{filterCount}</Badge>}</Button>
          {(filterCount > 0 || query.trim()) && <Button variant="ghost" size="md" className="min-h-11" icon="close" aria-label="Clear filters" title="Clear filters" onClick={clearFilters}/>}
        </div>
        {filtersOpen && <FeedbackFilters current={{period,category,theme,platform}} onClose={()=>setFiltersOpen(false)} onApply={value=>{setPeriod(value.period);setCategory(value.category);setTheme(value.theme);setPlatform(value.platform);setDetailOpen(false);setFiltersOpen(false)}}/>}
      </div>
      {mode === 'overview' && <FeedbackOverview items={scope} period={period} onInbox={openInbox} onTheme={drillTheme} onCategory={value=>{setCategory(value);openInbox('All')}} onPlatform={value=>{setPlatform(value);openInbox('All')}}/>}
      {mode === 'inbox' && <>
      <Panel as="section" padding="none" className={clsx('overflow-hidden border border-border-default shadow-none', detailOpen && 'hidden xl:block')} aria-label="Sample feedback queues">
        <div role="group" aria-label="Feedback status views" className="grid grid-cols-2 gap-1 p-2 lg:grid-cols-5">
          {views.map(view => <Button key={view} variant="plain" aria-pressed={status === view} onClick={() => selectQueue(view)} className={clsx('flex min-h-12 min-w-0 items-center justify-between gap-2 rounded-xl px-3 text-left transition-colors', status === view ? 'bg-primary-soft font-semibold text-primary' : 'text-text-secondary hover:bg-background-warm')}><span className="text-[13px]">{view === 'All' ? 'All feedback' : view}</span><span className={clsx('rounded-full px-2 py-0.5 text-[13px] font-semibold tabular-nums', status === view ? 'bg-primary text-on-primary' : 'bg-background-warm text-text-primary')}>{count(view)}</span></Button>)}
        </div>
      </Panel>
      <LiveMessage className="text-[12px] font-medium text-positive-ink empty:hidden">{announcement}</LiveMessage>

      <section className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,1fr)]" aria-label="Review sample feedback">
        <Panel as="section" padding="none" className={clsx('min-w-0 overflow-hidden border border-border-default shadow-none xl:block', detailOpen && 'hidden')}>
          <div className="border-b border-border-divider p-4"><h2 ref={listHeading} tabIndex={-1} className="text-[17px] font-semibold text-brand-navy focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2">{status === 'All' ? 'Feedback inbox' : `${status} feedback`}</h2><p className="text-[12px] text-text-secondary" aria-live="polite">{filtered.length} of {count(status)} examples{status !== 'All' && ' in this queue'}</p></div>
          {filtered.length === 0 ? <EmptyState title="No matching examples" description="Try a different search or open another queue." kind="filtered" actions={<Button variant="secondary" onClick={() => { clearFilters(); selectQueue('All') }}>Show all feedback</Button>} /> :
            <ul className="divide-y divide-border-divider" aria-label="Sample feedback list">
              {filtered.map(item => (
                <li key={item.id}>
                  <Button variant="plain" aria-pressed={item.id === selected?.id} onClick={() => selectItem(item.id)} className={clsx('group relative flex min-h-16 w-full min-w-0 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-background-warm', item.id === selected?.id ? 'bg-primary-soft' : 'bg-surface-card')}>
                    {item.id === selected?.id && <span aria-hidden className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary" />}
                    <span className={clsx('flex size-9 shrink-0 items-center justify-center rounded-full', categoryClass[item.category])}><HugeiconsIcon icon={AppIcons[item.category === 'Problem' ? 'alert' : item.category === 'Idea' ? 'generate' : 'mail']} size={18} strokeWidth={1.8} aria-hidden /></span>
                    <div className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-snug text-brand-navy">{item.title}</span><div className="mt-1 flex flex-wrap items-center gap-1.5"><CategoryPill category={item.category}/><span className="text-[11px] text-text-secondary">{item.platform} · {formatDate(item.date)}</span></div></div>
                    {status === 'All' && <StatusPill status={item.status} />}
                    <HugeiconsIcon icon={AppIcons.next} size={16} strokeWidth={1.8} className="shrink-0 text-text-secondary" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>}
        </Panel>

        <Panel as="section" padding="md" className={clsx('min-w-0 border border-border-default shadow-none xl:sticky xl:top-24 xl:block', !detailOpen && 'hidden')} aria-label="Sample feedback detail">
          <Button variant="ghost" size="sm" className="-ml-2 mb-3 xl:hidden" icon="back" onClick={backToInbox}>Back to inbox</Button>
          {selected && nextAction ? <>
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-medium text-text-secondary">{selected.id} · {formatDate(selected.date)}</span><StatusPill status={selected.status} /></div>
            <h2 ref={detailHeading} tabIndex={-1} className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-brand-navy focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2">{selected.title}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2"><CategoryPill category={selected.category}/><span className="text-[12px] font-medium text-text-secondary">{selected.platform} · {selected.theme}</span></div>
            <div className="mt-5 rounded-xl bg-background-warm p-4"><h3 className="mb-2 text-[12px] font-semibold text-text-secondary">Message</h3><p className="text-[14px] leading-relaxed text-text-primary">{selected.message}</p></div>
            <div className="mt-5 border-t border-border-divider pt-4"><h3 className="text-[14px] font-semibold text-brand-navy">Next step</h3><p className="mb-3 mt-1 text-[12px] text-text-secondary">{nextAction.hint}</p><Button variant="primary" icon={nextAction.next === 'Closed' ? 'done' : 'next'} className="w-full min-h-11" onClick={() => changeStatus(selected, nextAction.next)}>{nextAction.label}</Button><p className="mt-3 text-xs text-text-secondary">{selected.followUpConsent ? 'Follow-up is permitted. No message is sent by this action.' : 'No permission to contact this person.'}</p>{selected.followUpConsent && selected.status==='Reviewed' && <Button variant="secondary" className="mt-2 min-h-11 w-full" onClick={()=>changeStatus(selected,'Followed up')}>Record completed follow-up</Button>}{selected.status !== 'New' && <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => changeStatus(selected, 'New')}>Return to new</Button>}</div>
          </> : <EmptyState title="Select a message" description="Open a message from the inbox to review it." icon="mail" />}
        </Panel>
      </section>
      </>}
      <footer className="border-t border-border-divider pt-3 text-xs leading-relaxed text-text-secondary">
        <p role="note">Demonstration feedback only; live inbox not connected.</p>
        <details className="mt-2"><summary className="cursor-pointer font-medium text-brand-navy">Feedback connection details</summary>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><p className="max-w-[65ch] leading-relaxed">Status changes stay in this view. The intended support address <span className="break-words font-medium text-primary">support@forkthisapp.com</span> is unverified; no messages are sent.</p><Button variant="ghost" icon="vary" size="sm" onClick={resetSamples}>Reset examples</Button></div>
        </details>
      </footer>
    </div>
  )
}
