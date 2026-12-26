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
import { RankedCountRows } from '@/components/chart/RankedCountRows'
import { LineChart } from '@/components/chart/LineChart'
import { StatTile } from '@/components/chart/StatTile'
import { FilterBar, ScopeNote } from '@/components/chart/FilterBar'
import { ChartFrame, fmtCount, fmtPct } from '@/components/chart/primitives'
import { zeroResultRate, zeroResultSearches } from '@/lib/metrics/ai'
import { unseenLiveItems } from '@/lib/metrics/readout'
import { restaurantSearches } from '@/lib/metrics/restaurantSearches'
import { DemoAnalytics } from '@/components/chart/DashboardHighlights'
import { contentLeaders } from '@/lib/metrics/analyticsHighlights'
import { InsightDialog } from '@/components/chart/InsightDialog'
import { MissingSearches } from '@/components/chart/MissingSearches'
import { Section, SectionLink, SectionNav } from '@/components/chart/Section'
import type { Population } from '@/models/population'
import { dayRange, delta, withinWindow, type Range, type TimePoint } from '@/lib/metrics/window'
import { contentBySource, contentReach, type SourceContentRow, type ContentReach } from '@/lib/metrics/acquisition'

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
  const [dialog, setDialog] = useState<{label:string} | null>(null)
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
  const activity = useMemo(() => contentActivitySeries(pop, range, contentIds), [pop, range, contentIds])
  const previous = useMemo(() => contentActivitySeries(pop, range, contentIds, 1), [pop, range, contentIds])
  const opens = reach.reduce((sum,row)=>sum+row.views,0)
  const saves = reach.reduce((sum,row)=>sum+row.saves,0)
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
      searches: pop.events.filter(event=>event.kind==='search'&&withinWindow(event.at,range)).length,
      emptySearches: pop.events.filter(event=>event.kind==='search'&&event.resultCount===0&&withinWindow(event.at,range)).length,
    }
  }, [pop, items, range])

  const bestSource = bySource.filter((r) => r.savedPct !== null).sort((a, b) => (b.savedPct ?? 0) - (a.savedPct ?? 0))[0]
  const bestSaveKind = reach.filter(r => r.saveRatePct !== null).sort((a, b) => (b.saveRatePct ?? 0) - (a.saveRatePct ?? 0))[0]
  const dash = (n: number | null): string => (n === null ? '–' : fmtPct(n, 0))
  const activityTable={headers:['Date','Opens','Saves'],rows:activity.opens.map((point,index)=>[point.date,fmtCount(point.value),fmtCount(activity.saves[index].value)])}
  const reachTable={headers:['Content','Opens','Saves','Viewers','Viewers who saved','Saved one'],rows:reach.map(row=>[row.label,fmtCount(row.views),fmtCount(row.saves),fmtCount(row.viewers),row.saveRatePct===null?'—':fmtCount(row.savers),dash(row.saveRatePct)])}
  const sourceTable={headers:['Source','Visits','Opened','Saved','Opened a dish','Saved one'],rows:bySource.map(row=>[row.label,fmtCount(row.visits),row.openedPct===null?'—':fmtCount(row.opened),row.savedPct===null?'—':fmtCount(row.saved),dash(row.openedPct),dash(row.savedPct)])}

  return (
    <div className="analytics-page min-w-0">
      <header className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">Content analytics</h1>
        </div>
        <FilterBar compact families={['audience', 'catalogue']} />
      </header>
      <SectionNav
        items={[
          ['summary', 'Summary'],
          ['readers', 'Who reads and saves'],
          ['working', 'What is working'],
          ['missing', 'What is missing'],
        ]}
      />

      <section id="summary" aria-label="Content highlights" className="mb-6 scroll-mt-32 space-y-4">
        <div className="grid min-w-0 grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile label="Dish opens" value={fmtCount(opens)} sub="Recipe & fast-hack views" delta={delta(opens,previous.opens.reduce((sum,point)=>sum+point.value,0))}/>
          <StatTile label="Dish saves" value={fmtCount(saves)} sub="Save events, not unique people" delta={delta(saves,previous.saves.reduce((sum,point)=>sum+point.value,0))}/>
          <StatTile label="Live items with no opens" value={fmtCount(kpis.unseen)} sub={`Of ${fmtCount(kpis.live)} published items`}/>
          <StatTile label="No-result searches" value={kpis.searches?fmtPct(kpis.emptyRate):'—'} sub={kpis.searches?`${fmtCount(kpis.emptySearches)} of ${fmtCount(kpis.searches)} searches`:'No search activity in this range'}/>
        </div>
        <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-2">
          <ChartFrame emphasis="lead" title="Content activity over time" note="Daily opens and saves of recipes and fast hacks in the selected view. Counts are events, not people." table={activityTable}>
            <LineChart series={[{label:'Opens',points:activity.opens},{label:'Saves',points:activity.saves}]} height={206}/>
          </ChartFrame>
          <Panel as="section" aria-label="Content leaders" padding="md" className="flex min-w-0 flex-col">
            <h3 className="text-[16px] font-bold text-brand-navy">What’s leading</h3>
            <p className="mt-1 text-[12px] text-text-secondary">{filters.status?'Items matching your catalogue status':'Published catalogue'}</p>
            <ContentLeaderRows data={leaders} />
            <div className="mt-4 border-t border-border-divider pt-3">
              <h3 className="text-xs font-semibold text-positive-ink">Strongest save rate</h3>
              {bestSaveKind ? <p className="mt-1 text-sm text-text-secondary"><strong className="text-brand-navy">{bestSaveKind.label} · {dash(bestSaveKind.saveRatePct)}</strong> ({fmtCount(bestSaveKind.savers)} of {fmtCount(bestSaveKind.viewers)} viewers saved)</p> : <p className="mt-1 text-sm text-text-secondary">Not enough viewers to compare.</p>}
            </div>
          </Panel>
        </div>
      </section>

      <Section id="readers" title="Opens and saves" actions={<SectionLink to="/users">See where people come from</SectionLink>}>
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
          <ChartFrame title="From opening to saving" table={reachTable} note="For each content type: viewers who also saved during the same period. Not a sequential conversion funnel. Small groups have no rate.">
            <ViewerConversion rows={reach} />
          </ChartFrame>
          <ChartFrame title="Which traffic sources drive saves" table={sourceTable} note="Opened: share of visits. Saved: share of opening visits that also included a save. Rates have different denominators.">
            <SourceConversion rows={bySource} bestSource={bestSource?.label}/>
          </ChartFrame>
        </div>
      </Section>

      <Section id="working" title="Content performance" >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold text-text-primary">Rank within each type</span>
        <div className="flex gap-1" role="group" aria-label="Rank by">
          {(['views', 'saves'] as const).map((m) => (
            <Chip key={m} selected={rankBy === m} onClick={() => setRankBy(m)}>
              {m === 'views' ? 'Most viewed' : 'Most saved'}
            </Chip>
          ))}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <ChartFrame
          title={rankBy === 'views' ? 'Recipes people open most' : 'Recipes people save most'}

        >
          <SimpleRanking stats={topRecipes} measure={rankBy} />
        </ChartFrame>

        {/* Kept apart from recipes: hacks are viewed far more, so a single
            mixed list would be almost all hacks. */}
        <ChartFrame
          title={rankBy === 'views' ? 'Fast hacks people open most' : 'Fast hacks people save most'}

        >
          <SimpleRanking stats={topHacks} measure={rankBy} />
        </ChartFrame>
      </div>

      <div className="grid min-w-0 items-stretch gap-4 lg:grid-cols-2">
        <Panel padding="md" as="section" className="flex min-w-0 flex-col justify-center border border-border-default">
          <h3 className="text-sm font-bold text-status-review-text">Needs a look</h3>
          {bottom[0] ? <>
            <Link to={`/content/${KIND_ROUTE[bottom[0].kind]}/${bottom[0].id}`} className="mt-3 break-words text-xl font-bold text-brand-navy underline-offset-2 hover:underline focus-visible:underline">{bottom[0].title}</Link>
            <p className="mt-2 text-sm text-text-secondary">{fmtCount(bottom[0].views)} opens · {fmtCount(bottom[0].saves)} saves</p>
            <p className="mt-2 text-xs text-text-secondary">Lowest combined activity among comparable published items.</p>
          </> : <p className="mt-2 text-sm text-text-secondary">No item flagged in the comparable groups.</p>}
        </Panel>
        <ChartFrame title="Live items with less activity" note={`${fmtCount(pool)} published items. ${underperformerNote}`}>
          {bottom.length === 0 ? <p className="py-6 text-center text-sm text-text-secondary">{unjudged.length > 0 ? 'Not enough live items to compare every content type yet.' : 'No live items fall below their type’s midpoint.'}</p> : <PerformanceTable stats={bottom} showType />}
        </ChartFrame>
      </div>
      </Section>

      <Section id="missing" title="Search demand & coverage">
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
          <ChartFrame title="Searches that found nothing" note="Counts are no-result searches in the selected period.">
            <MissingSearches searches={zeroResults} onCreate={query=>navigate(`/content/hacks/new?title=${encodeURIComponent(query)}`)} />
          </ChartFrame>
          <ChartFrame title="Fast hacks per restaurant" actions={<ScopeNote>Catalogue</ScopeNote>} note="Counts include restaurants with no fast hacks. Restaurant search mentions are audience activity, not catalogue inventory.">
            {restaurants.length ? <>
              <div className="mb-3 flex flex-wrap items-baseline gap-2">
                <strong className="text-2xl font-bold tabular-nums text-brand-navy">{fmtCount(restaurants.filter(row=>row.value>0).length)}</strong>
                <span className="text-sm text-text-secondary">of {fmtCount(restaurants.length)} restaurants have a fast hack</span>
              </div>
              <div role="region" aria-label="Restaurant coverage" tabIndex={restaurants.length>8?0:undefined} className={restaurants.length>8?'max-h-80 overflow-y-auto rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-focus':undefined}>
                <RankedCountRows rows={restaurants} scaleRows={restaurants} label="Fast hacks per restaurant" unit={{singular:'fast hack',plural:'fast hacks'}} onSelect={restaurant=>setDialog({label:restaurant.label})}/>
              </div>
            </> : <p className="py-4 text-sm text-text-secondary">No restaurants match these filters.</p>}
            <div className="mt-3 border-t border-border-divider pt-3">
              <h3 className="mb-2 text-sm font-bold text-brand-navy">Restaurants people search for</h3>
              <RestaurantMentions rows={restaurantQueries} />
            </div>
          </ChartFrame>
        </div>
      </Section>
      {dialog && <InsightDialog title={dialog.label} onClose={() => setDialog(null)}>
        <ul className="divide-y divide-border-divider">{items.filter((item) => item.kind === 'hack' && (restaurantNameFor(item) ?? 'Unassigned') === dialog.label).map((item) => <li key={item.id}><Link to={`/content/hacks/${item.id}`} className="block py-3 text-[13px] text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{titleFor(item)}</Link></li>)}{!items.some((item) => item.kind === 'hack' && (restaurantNameFor(item) ?? 'Unassigned') === dialog.label) && <li className="text-[13px] text-text-secondary">No fast hacks for this restaurant.</li>}</ul>
      </InsightDialog>}
      <DemoAnalytics />
    </div>
  )
}

/** Compact ranked rows with direct counts rather than progress-like tracks. */
function SimpleRanking({ stats, measure }: { stats: ContentStat[]; measure: 'views' | 'saves' }) {
  if (!stats.length) return <p className="py-3 text-[13px] text-text-secondary">No content matches these filters.</p>
  return <ol aria-label={`${measure === 'views' ? 'Views' : 'Saves'} by content`} className="divide-y divide-border-divider">
    {stats.map((item,index) => <li key={item.id} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-[13px]">
      <span aria-hidden className="tabular-nums text-text-secondary font-medium">{index+1}</span>
      <Link to={`/content/${KIND_ROUTE[item.kind]}/${item.id}`} className="min-w-0 break-words font-medium text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{item.title || 'Untitled'}</Link>
      <span className="min-w-[34px] text-right font-semibold tabular-nums text-text-primary">{fmtCount(item[measure])}</span>
    </li>)}
  </ol>
}

function RestaurantMentions({ rows }: { rows: { label: string; value: number }[] }) {
  const total = rows.reduce((sum,row) => sum + row.value,0)
  if (!rows.length) return <p className="py-3 text-[13px] text-text-secondary">No searches mention a known restaurant in this period.</p>
  return <>
    <p className="mb-2 text-xl font-bold tabular-nums text-brand-navy">{fmtCount(total)} <span className="text-xs font-medium text-text-secondary">mentions</span></p>
    <div role="region" aria-label="All restaurant search mentions" tabIndex={rows.length>8?0:undefined} className={rows.length>8?'max-h-72 overflow-y-auto rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-focus':undefined}>
    <ul aria-label="Restaurant search mentions" className="divide-y divide-border-divider">
      {rows.map((row,index) => <li key={row.label} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 py-2 text-[12px]">
        <span aria-hidden className="tabular-nums text-text-secondary">{index+1}</span>
        <span className="break-words font-medium text-text-primary">{row.label}</span>
        <span className="min-w-[34px] text-right font-semibold tabular-nums">{fmtCount(row.value)} <span className="font-normal text-text-secondary">/ {fmtCount(total)}</span></span>
      </li>)}
    </ul>
    </div>
  </>
}

/** Counts events in the same fixed UTC buckets and catalogue cut as the KPI.
 * Keeps a real zero in a day with no matching events, never creates a rate. */
export function contentActivitySeries(pop: Population, range: Range, allowed: ReadonlySet<string>, back=0): { opens:TimePoint[]; saves:TimePoint[] } {
  const values = new Map(dayRange(range,back).map(date=>[date,{opens:0,saves:0}]))
  for(const event of pop.events) {
    if(!event.contentId || !allowed.has(event.contentId) || !/^(content_recipe_|content_hack_)/.test(event.contentId) || !withinWindow(event.at,range,back)) continue
    const bucket=values.get(new Date(event.at).toISOString().slice(0,10)); if(!bucket) continue
    if(event.kind==='view') bucket.opens++
    if(event.kind==='save') bucket.saves++
  }
  return {opens:[...values].map(([date,value])=>({date,value:value.opens})),saves:[...values].map(([date,value])=>({date,value:value.saves}))}
}

function ContentLeaderRows({ data }: { data: ReturnType<typeof contentLeaders> }) {
  const rows = [
    { label: 'Most opened recipe', title: data.recipe?.title, views: data.recipe?.views, href: data.recipe ? `/content/${KIND_ROUTE.recipe}/${data.recipe.id}` : undefined },
    { label: 'Most opened fast hack', title: data.hack?.title, views: data.hack?.views, href: data.hack ? `/content/${KIND_ROUTE.hack}/${data.hack.id}` : undefined },
    { label: 'Top restaurant by hack opens', title: data.restaurant?.name, views: data.restaurant?.views },
  ]
  return <div className="mt-3 flex flex-col divide-y divide-border-divider">
    {rows.map(row=><div key={row.label} className="min-w-0 py-3">
      <h3 className="text-xs font-semibold text-text-secondary">{row.label}</h3>
      {row.title?<div className="mt-1 flex items-start justify-between gap-3"><p className="min-w-0 break-words text-sm font-bold text-brand-navy">{row.href?<Link to={row.href} className="underline-offset-2 hover:underline focus-visible:underline">{row.title}</Link>:row.title}</p>
      <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-brand-navy">{fmtCount(row.views??0)} <span className="text-xs font-normal text-text-secondary">opens</span></p></div>:<p className="mt-1 text-xs text-text-secondary">No opens in this period.</p>}
    </div>)}
  </div>
}

/** Actual unique viewers and the subset who saved. The remainder is not
 * a guessed conversion; it is the observed complement in the same period. */
function ViewerConversion({rows}:{rows:ContentReach[]}) {
  return <div className="space-y-4 py-2" aria-label="Viewers and viewers who saved by content type">
    <ul className="divide-y divide-border-divider">
      {rows.map(row=><li key={row.label} className="py-3 first:pt-0">
        <h4 className="text-sm font-semibold text-brand-navy">{row.label}</h4>
        {row.saveRatePct===null ? <p className="mt-2 text-xs text-text-secondary">Not enough viewers to compare.</p> :
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold tabular-nums text-brand-navy"><strong className="text-2xl">{fmtCount(row.savers)}</strong><span className="text-base text-text-secondary"> of {fmtCount(row.viewers)}</span><span className="ml-1 text-xs font-normal text-text-secondary">viewers saved</span></p>
            <span className="text-sm font-semibold tabular-nums text-brand-navy">{fmtPct(row.saveRatePct,0)}</span>
          </div>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
          {row.saveRatePct===null && <span>{fmtCount(row.viewers)} viewers</span>}
          <span>{fmtCount(row.views)} opens · {fmtCount(row.saves)} saves</span>
        </div>
      </li>)}
    </ul>
    <div className="border-t border-border-divider pt-3">
      <h4 className="text-sm font-bold text-brand-navy">Opens per viewer</h4>
      <p className="mt-1 text-xs text-text-secondary">Total dish opens divided by distinct viewers in this period.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {rows.map(row=><div key={row.label} className="rounded-xl bg-background-warm p-3"><p className="text-xs font-medium text-text-secondary">{row.label}</p><p className="mt-1 text-xl font-bold tabular-nums text-brand-navy">{row.saveRatePct!==null?(row.views/row.viewers).toFixed(1):'—'}</p></div>)}
      </div>
    </div>
  </div>
}

function SourceConversion({rows,bestSource}:{rows:SourceContentRow[];bestSource?:string}) {
  if(!rows.length)return <p className="py-6 text-sm text-text-secondary">No visits in the selected period.</p>
  return <div className="pt-1">
    <table aria-label="Opening and saving rates by traffic source" className="w-full table-fixed text-[12px]">
      <thead><tr className="border-b border-border-divider text-[11px] text-text-secondary"><th scope="col" className="w-[36%] py-2 pr-2 text-left">Source</th><th scope="col" className="py-2 px-1 text-right">Opened / visits</th><th scope="col" className="py-2 pl-1 text-right">Saved / openers</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.label} className="border-b border-border-divider last:border-b-0">
        <th scope="row" className="py-3 pr-2 text-left font-semibold text-brand-navy">{row.label}{row.label===bestSource&&<span className="mt-1 block w-fit rounded-full bg-positive px-1.5 py-0.5 text-[10px] font-semibold text-positive-ink">Best save rate</span>}</th>
        {([{label:'Opened',part:row.opened,total:row.visits,pct:row.openedPct},{label:'Saved',part:row.saved,total:row.opened,pct:row.savedPct}]).map(metric=><td key={metric.label} className="px-1 py-3 text-right tabular-nums">
          {metric.pct===null?<><span className="font-semibold text-text-secondary">—</span><span className="block text-[10px] text-text-secondary">Not enough data</span></>:<><span className="font-semibold text-brand-navy">{fmtCount(metric.part)} of {fmtCount(metric.total)}</span><span className="block text-[11px] text-text-secondary">{fmtPct(metric.pct,0)}</span></>}
        </td>)}
      </tr>)}</tbody>
    </table>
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
        <tbody>{stats.map((stat) => <tr key={stat.id} className="border-b border-border-divider last:border-0"><th scope="row" className="px-2 py-2 font-medium"><Link to={`/content/${KIND_ROUTE[stat.kind]}/${stat.id}`} className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-focus">{stat.title || 'Untitled'}</Link></th>{showType && <td className="px-2 py-2 text-text-secondary">{KIND_LABEL[stat.kind]}</td>}<td className="px-2 py-2 text-right tabular-nums text-text-primary">{fmtCount(stat.views)}</td><td className="px-2 py-2 text-right tabular-nums text-text-primary">{fmtCount(stat.saves)}</td><td className="px-2 py-2 text-right tabular-nums text-text-secondary">{trendLabel(stat)}</td></tr>)}</tbody>
      </table>
      <p className="mt-3 text-[11px] text-text-tertiary">* Change in views and saves combined versus the previous period.</p>
    </div>
  )
}
