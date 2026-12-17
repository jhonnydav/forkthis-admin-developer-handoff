import { Button } from "@/components/ui/Button"
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { population } from '@/data/population'
import { useFilters } from '@/state/filtersStore'
import { filterContent, filterPopulation } from '@/lib/metrics/filter'
import { useContentItems } from '@/state/contentStore'
import {
  bottomContent,
  hacksPerRestaurant,
  topContent,
  trendOf,
  underJudgedKinds,
  underperformerPool,
  type ContentStat,
} from '@/lib/metrics/content'
import { KIND_LABEL, KIND_ROUTE, restaurantNameFor, titleFor } from '@/lib/contentDisplay'
import { Chip, Panel } from '@/components/ui'
import { plural } from '@/lib/plain'
import { CountColumns } from '@/components/chart/CountColumns'
import { FilterBar, PageHeader, ScopeNote } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct } from '@/components/chart/primitives'
import { zeroResultRate, zeroResultSearches } from '@/lib/metrics/ai'
import { unseenLiveItems } from '@/lib/metrics/readout'
import { StatTile } from '@/components/chart/StatTile'
import { restaurantSearches } from '@/lib/metrics/restaurantSearches'
import { Donut } from '@/components/chart/Donut'
import { ContentLeaders, DemoAnalytics } from '@/components/chart/DashboardHighlights'
import { contentLeaders } from '@/lib/metrics/analyticsHighlights'
import { InsightDialog } from '@/components/chart/InsightDialog'
import { MissingSearches } from '@/components/chart/MissingSearches'
import { CHART_PALETTE, CHART_SEQUENTIAL } from '@/theme/tokens'
import { Section, SectionLink, SectionNav, InlineBar, MetricTable, type Column } from '@/components/chart/Section'
import { contentBySource, contentReach, type SourceContentRow } from '@/lib/metrics/acquisition'

/** §7.4 A-13 — Content (was Content Performance). Every row links into the editor for
 * that item; a performance view you cannot act from is a report, not a tool. */
export function ContentPerformance() {
  const allItems = useContentItems()
  const navigate = useNavigate()
  const filters = useFilters()
  const range = filters.range
  /** One narrowing for the whole page — every metric below reads `pop`, so a
   * metric cannot forget to honour the active filter. */
  const pop = useMemo(() => filterPopulation(population, filters), [filters])
  /** Catalogue cuts apply here too — this page joins the two subjects, so a
   * status or author set on the content list narrows these rankings as well. */
  const items = useMemo(() => filterContent(allItems, filters), [allItems, filters])

  /** The toggle changes the measure and ordering of both rankings. */
  const [rankBy, setRankBy] = useState<'views' | 'saves'>('views')
  const [dialog, setDialog] = useState<{ kind: 'search'; label?: string } | { kind: 'restaurants'; label?: string } | null>(null)
  const bottom = useMemo(() => bottomContent(pop, items, range), [pop, items, range])
  /** How many items the underperformer list chose from. */
  const pool = useMemo(() => underperformerPool(items), [items])
  /** Kinds with too few published items to have a meaningful middle. Named
   * on the panel rather than silently dropped — a list that quietly stops
   * covering fast hacks reads as "no hacks are lagging", which is a
   * different and much more reassuring claim than the truth. */
  const unjudged = useMemo(() => underJudgedKinds(items), [items])
  const underperformerNote = useMemo(() => {
    const skipped =
      unjudged.length > 0
        ? ` ${unjudged.map((k) => KIND_LABEL[k]).join(' and ')} are not ranked yet — fewer than four are live.`
        : ''
    return `Live items used less than most of their type, least used first.${skipped}`
  }, [unjudged])
  /** Separate rankings by kind. Recipes and hacks
   * are produced by different people against different briefs, so a mixed
   * top-10 answers neither team's question — hacks out-view recipes by
   * roughly 5x here, so the mixed list is effectively a hack list.
   * `topContent` needs no kind parameter for this: narrowing the catalogue
   * it is given narrows the ranking. */
  const topRecipes = useMemo(
    () => topContent(pop, items.filter((i) => i.kind === 'recipe'), range, rankBy, 6),
    [pop, items, range, rankBy],
  )
  const topHacks = useMemo(
    () => topContent(pop, items.filter((i) => i.kind === 'hack'), range, rankBy, 6),
    [pop, items, range, rankBy],
  )
  const restaurants = useMemo(() => hacksPerRestaurant(items), [items])
  /** Moved here from the removed AI section: a search that comes back empty
   * is demand the catalogue does not answer, which is a coverage question,
   * not an AI one. */
  const zeroResults = useMemo(() => zeroResultSearches(pop, range), [pop, range])
  const restaurantQueries = useMemo(() => restaurantSearches(pop, allItems, range), [pop, allItems, range])
  /** The headline strip: four figures a catalogue owner checks before looking
   * at any ranking. All read the same filtered population as the panels below
   * them, so narrowing the page narrows these too. */
  const contentIds = useMemo(() => new Set(items.map(i => i.id)), [items])
  const reach = useMemo(() => contentReach(pop, range, contentIds), [pop, range, contentIds])
  // Default leaders show the live catalogue. An explicit status selection may
  // surface a formerly live item's historical sample activity.
  const leaders = useMemo(() => contentLeaders(pop, filters.status ? items : items.filter(i => i.status === 'published'), range), [pop, items, range, filters.status])
  const bySource = useMemo(() => contentBySource(pop, range, contentIds), [pop, range, contentIds])
  const kpis = useMemo(() => {
    const live = items.filter((i) => i.status === 'published' && i.kind !== 'restaurant').length
    return {
      live,
      unseen: unseenLiveItems(pop, items, range),
      emptyRate: zeroResultRate(pop, range),
    }
  }, [pop, items, range])

  const maxViews = Math.max(1, ...reach.map((r) => r.views))
  const bestSource = bySource.filter((r) => r.savedPct !== null).sort((a, b) => (b.savedPct ?? 0) - (a.savedPct ?? 0))[0]
  const bestSaveKind = reach.filter(r => r.saveRatePct !== null).sort((a, b) => (b.saveRatePct ?? 0) - (a.saveRatePct ?? 0))[0]
  const dash = (n: number | null): string => (n === null ? '–' : fmtPct(n, 0))
  const reachColumns: Column<(typeof reach)[number]>[] = [
    { key: 'kind', header: 'Content', render: (r) => r.label },
    { key: 'views', header: 'Opens', render: (r) => (<span className="grid min-w-[110px] gap-1"><span className="font-semibold">{fmtCount(r.views)}</span><InlineBar value={r.views} max={maxViews} /></span>) },
    { key: 'people', header: 'People', align: 'right', render: (r) => fmtCount(r.viewers) },
    { key: 'saves', header: 'Saves', align: 'right', hideBelow: 'sm', render: (r) => fmtCount(r.saves) },
    { key: 'rate', header: 'Saved one', align: 'right', render: (r) => dash(r.saveRatePct) },
  ]
  const sourceColumns: Column<SourceContentRow>[] = [
    { key: 'source', header: 'Source', render: (r) => r.label },
    { key: 'visits', header: 'Visits', align: 'right', render: (r) => fmtCount(r.visits) },
    { key: 'opened', header: 'Opened a dish', align: 'right', render: (r) => dash(r.openedPct) },
    { key: 'saved', header: 'Saved one', align: 'right', render: (r) => <span className={r === bestSource ? 'font-bold text-positive-ink' : ''}>{dash(r.savedPct)}</span> },
  ]

  return (
    <div>
      <PageHeader
        title="Content analytics"
        description="Opens, saves and unmet searches."
        controls={<FilterBar families={['audience', 'catalogue']} />}
      />

      <div className="mb-3"><DemoAnalytics /></div>
      <SectionNav
        items={[
          ['summary', 'Summary'],
          ['readers', 'Who reads and saves'],
          ['working', 'What is working'],
          ['missing', 'What is missing'],
        ]}
      />

      <section id="summary" aria-label="Content highlights" className="mb-8 scroll-mt-32 space-y-4">
        <ContentLeaders data={leaders} />
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile label="Dish opens" value={fmtCount(reach.reduce((sum, row) => sum + row.views, 0))} sub="Recipes and fast hacks in this view" />
          <StatTile label="Live items with no opens" value={fmtCount(kpis.unseen)} sub={`Of ${fmtCount(kpis.live)} published recipes and fast hacks`} />
          <StatTile label="No-result searches" value={fmtPct(kpis.emptyRate)} sub="Share of all searches in this audience" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Panel padding="md" className="min-w-0">
            <h3 className="text-xs font-semibold text-positive-ink">Strongest save rate</h3>
            {bestSaveKind ? <p className="mt-2 text-sm text-text-secondary"><strong className="text-brand-navy">{bestSaveKind.label} · {fmtPct(bestSaveKind.saveRatePct ?? 0, 0)}</strong> ({fmtCount(bestSaveKind.savers)} of {fmtCount(bestSaveKind.viewers)} viewers saved)</p> : <p className="mt-2 text-sm text-text-secondary">Not enough viewers to compare.</p>}
          </Panel>
          <Panel padding="md" className="min-w-0">
            <h3 className="text-xs font-semibold text-status-review-text">Needs a look</h3>
            {bottom[0] ? <p className="mt-2 text-sm text-text-secondary">
              <Link to={`/content/${KIND_ROUTE[bottom[0].kind]}/${bottom[0].id}`} className="font-semibold text-brand-navy underline-offset-2 hover:underline">{bottom[0].title}</Link> · {fmtCount(bottom[0].views)} opens, {fmtCount(bottom[0].saves)} saves. Below its type’s midpoint.
            </p> : <p className="mt-2 text-sm text-text-secondary">No item flagged in the comparable groups.</p>}
          </Panel>
        </div>
      </section>

      <Section id="readers" title="Who reads and saves" actions={<SectionLink to="/users">See where people come from</SectionLink>}>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <ChartFrame
            emphasis="lead"
            title="From opening to saving"
            takeaway={
              reach.every((r) => r.saveRatePct !== null)
                ? `${fmtPct(reach[0].saveRatePct ?? 0, 0)} of people who opened a recipe saved one; ${fmtPct(reach[1].saveRatePct ?? 0, 0)} for fast hacks.`
                : undefined
            }
            note="Of the people who opened each kind of content, the share who also saved one."
          >
            <MetricTable
              caption="Opening and saving by kind of content"
              columns={reachColumns}
              rows={reach}
              rowKey={(r) => r.label}
            />
          </ChartFrame>
          <ChartFrame
            title="Which sources bring people who save"
            takeaway={bestSource ? `${bestSource.label} visits are the most likely to end in a save: ${fmtPct(bestSource.savedPct ?? 0, 0)} of those that opened a dish.` : undefined}
            note="Each row is a traffic source. “Opened a dish” is the share of its visits; “Saved one” is the share of those."
          >
            <MetricTable
              caption="Opening and saving by traffic source"
              columns={sourceColumns}
              rows={bySource}
              rowKey={(r) => r.label}
            />
          </ChartFrame>
        </div>
      </Section>

      <Section id="working" title="What is working" >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold text-text-primary">Show</span>
        <div className="flex gap-1" role="group" aria-label="Rank by">
          {(['views', 'saves'] as const).map((m) => (
            <Chip key={m} selected={rankBy === m} onClick={() => setRankBy(m)}>
              {m === 'views' ? 'Most viewed' : 'Most saved'}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartFrame
          title={rankBy === 'views' ? 'Recipes people open most' : 'Recipes people save most'}
          takeaway={
            topRecipes[0]
              ? `${topRecipes[0].title} leads with ${plural(topRecipes[0][rankBy], rankBy === 'views' ? 'view' : 'save')}.`
              : undefined
          }

        >
          <SimpleRanking stats={topRecipes} measure={rankBy} />
        </ChartFrame>

        {/* Kept apart from recipes: hacks are viewed far more, so a single
            mixed list would be almost all hacks. */}
        <ChartFrame
          title={rankBy === 'views' ? 'Fast hacks people open most' : 'Fast hacks people save most'}
          takeaway={
            topHacks[0]
              ? `${topHacks[0].title} leads with ${plural(topHacks[0][rankBy], rankBy === 'views' ? 'view' : 'save')}.`
              : undefined
          }

        >
          <SimpleRanking stats={topHacks} measure={rankBy} />
        </ChartFrame>
      </div>

      <div className="mb-6">
        <ChartFrame title="Restaurants people search for" note="Searches that mention a known restaurant by name. This does not include restaurant page views or searches using other names.">
          {restaurantQueries.length ? <Donut slices={restaurantQueries} totalLabel="mentions" /> : <p className="py-6 text-[13px] text-text-secondary">No searches mention a known restaurant in this period.</p>}
        </ChartFrame>
      </div>

      <div className="mb-4">
        <ChartFrame
          title="Live items with less activity"
          takeaway={bottom.length === 0 ? undefined : `${bottom[0].title} is the least used of the ${plural(pool, 'live item')} ranked here.`}
          note={underperformerNote}
        >
          {bottom.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-default p-6 text-center text-[12px] text-text-secondary">
              {unjudged.length > 0 ? 'Not enough live items to compare every content type yet.' : 'No live items fall below their type’s midpoint.'}
            </div>
          ) : (
            <PerformanceTable stats={bottom} showType />
          )}
        </ChartFrame>
      </div>

      </Section>

      <Section id="missing" title="What is missing" >

      <div className="mb-4">
        <ChartFrame
          title="Searches that found nothing"
          note="Counts are no-result searches in the selected period."
        >
          <MissingSearches
            searches={zeroResults}
            onExplore={() => setDialog({ kind: 'search' })}
            onCreate={(query) => navigate(`/content/hacks/new?title=${encodeURIComponent(query)}`)}
          />
        </ChartFrame>
      </div>

      <div className="mb-6">
        <ChartFrame
          actions={<ScopeNote>Catalogue</ScopeNote>}
          title="Fast hacks per restaurant"
          note="Counts include restaurants with no fast hacks."
        >
          {restaurants.length ? <><CountColumns rows={restaurants} label="Fast hacks per restaurant" unit={{ singular: 'fast hack', plural: 'fast hacks' }} onSelect={(restaurant) => setDialog({ kind: 'restaurants', label: restaurant.label })} /><Button variant="plain" type="button" className="mt-4 rounded-lg px-3 py-2 text-[13px] font-semibold text-primary underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-focus" onClick={() => setDialog({ kind: 'restaurants' })}>View all restaurants</Button></> : <p className="py-6 text-[13px] text-text-secondary">No restaurants match these filters.</p>}
        </ChartFrame>
      </div>
      </Section>
      {dialog && <InsightDialog title={dialog.kind === 'search' ? dialog.label ?? 'Searches that found nothing' : dialog.label ?? 'Fast hacks by restaurant'} onClose={() => setDialog(null)}>
        {dialog.kind === 'search' ? dialog.label ? <div><p className="mb-4 text-[13px] text-text-secondary">This search found no results {plural(zeroResults.find((item) => item.label === dialog.label)?.value ?? 0, 'time')} in this period.</p><Button variant="plain" type="button" onClick={() => navigate(`/content/hacks/new?title=${encodeURIComponent(dialog.label!)}`)} className="rounded-xl bg-primary px-4 py-3 text-[13px] font-semibold text-on-primary focus-visible:ring-2 focus-visible:ring-focus">Create a fast hack</Button></div> : <div className="flex flex-col items-center"><p className="rounded-full bg-primary px-5 py-3 text-center text-[13px] font-semibold text-on-primary">Missing searches</p><div aria-hidden className="h-6 w-px bg-border-strong" /><ul className="flex flex-wrap justify-center gap-2 border-t border-border-divider pt-4">{zeroResults.map((item) => <li key={item.label}><Button variant="plain" type="button" onClick={() => setDialog({ kind: 'search', label: item.label })} className="rounded-full bg-icon-well px-4 py-3 text-left text-[12px] text-icon-well-ink hover:bg-positive focus-visible:ring-2 focus-visible:ring-focus">{item.label} <span className="font-semibold">{plural(item.value, 'search', 'searches')}</span></Button></li>)}</ul></div> : dialog.label ? <ul className="divide-y divide-border-divider">{items.filter((item) => item.kind === 'hack' && (restaurantNameFor(item) ?? 'Unassigned') === dialog.label).map((item) => <li key={item.id}><Link to={`/content/hacks/${item.id}`} className="block py-3 text-[13px] text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{titleFor(item)}</Link></li>)}{!items.some((item) => item.kind === 'hack' && (restaurantNameFor(item) ?? 'Unassigned') === dialog.label) && <li className="text-[13px] text-text-secondary">No fast hacks for this restaurant.</li>}</ul> : <ul className="divide-y divide-border-divider">{restaurants.map((item) => <li key={item.label}><Button variant="plain" type="button" onClick={() => setDialog({ kind: 'restaurants', label: item.label })} className="flex w-full justify-between gap-4 py-3 text-left text-[13px] text-primary focus-visible:ring-2 focus-visible:ring-focus"><span>{item.label}</span><span>{plural(item.value, 'fast hack')}</span></Button></li>)}</ul>}
      </InsightDialog>}
    </div>
  )
}

function SimpleRanking({ stats, measure }: { stats: ContentStat[]; measure: 'views' | 'saves' }) {
  const max = Math.max(1, ...stats.map((item) => item[measure]))
  if (!stats.length) return <p className="py-6 text-[13px] text-text-secondary">No content matches these filters.</p>
  const colors = [...CHART_PALETTE, CHART_SEQUENTIAL[1], CHART_SEQUENTIAL[4]]
  return <div>
    <div aria-hidden className="grid h-44 grid-cols-6 items-end gap-2 border-b border-border-divider px-1">
      {stats.map((item, index) => <div key={item.id} className="flex h-full min-w-0 flex-col items-center justify-end gap-1"><span className="text-[11px] font-semibold tabular-nums text-text-secondary">{fmtCount(item[measure])}</span><div className="w-full max-w-10 rounded-t-md" style={{ height: `${item[measure] / max * 140}px`, backgroundColor: colors[index] }} /></div>)}
    </div>
    <ol aria-label={`${measure === 'views' ? 'Views' : 'Saves'} by content`} className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">{stats.map((item, index) => <li key={item.id} className="flex min-w-0 items-start gap-2 text-[12px]"><span aria-hidden className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[index] }} /><Link to={`/content/${KIND_ROUTE[item.kind]}/${item.id}`} className="min-w-0 flex-1 font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{item.title || 'Untitled'}</Link><span className="shrink-0 tabular-nums text-text-secondary">{fmtCount(item[measure])}</span></li>)}</ol>
  </div>
}

/** Change in combined views and saves, or an em dash without a prior baseline. */
function trendLabel(s: ContentStat): string {
  const t = trendOf(s)
  if (t === null) return '—'
  return `${t >= 0 ? '+' : ''}${t.toFixed(0)}%`
}

export function PerformanceTable({ stats, showType = false }: { stats: ContentStat[]; showType?: boolean }) {
  if (!stats.length) return <p className="py-6 text-[13px] text-text-secondary">No content matches these filters.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[380px] border-collapse text-left text-[12px]">
        <thead><tr className="border-b border-border-divider text-text-secondary"><th scope="col" className="px-2 py-2 font-semibold">Content</th>{showType && <th scope="col" className="px-2 py-2 font-semibold">Type</th>}<th scope="col" className="px-2 py-2 text-right font-semibold">Views</th><th scope="col" className="px-2 py-2 text-right font-semibold">Saves</th><th scope="col" className="px-2 py-2 text-right font-semibold">Change*</th></tr></thead>
        <tbody>{stats.map((stat) => <tr key={stat.id} className="border-b border-border-divider last:border-0"><th scope="row" className="px-2 py-3 font-medium"><Link to={`/content/${KIND_ROUTE[stat.kind]}/${stat.id}`} className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{stat.title || 'Untitled'}</Link></th>{showType && <td className="px-2 py-3 text-text-secondary">{KIND_LABEL[stat.kind]}</td>}<td className="px-2 py-3 text-right tabular-nums text-text-primary">{fmtCount(stat.views)}</td><td className="px-2 py-3 text-right tabular-nums text-text-primary">{fmtCount(stat.saves)}</td><td className="px-2 py-3 text-right tabular-nums text-text-secondary">{trendLabel(stat)}</td></tr>)}</tbody>
      </table>
      <p className="mt-3 text-[11px] text-text-tertiary">* Change in views and saves combined versus the previous period.</p>
    </div>
  )
}
