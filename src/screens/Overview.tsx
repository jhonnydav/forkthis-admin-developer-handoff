import { LiveMessage, Button, Panel } from '@/components/ui'
import { useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { AppIcons } from '@/theme/icons'
import { population } from '@/data/population'
import { useFilters } from '@/state/filtersStore'
import { filterPopulation } from '@/lib/metrics/filter'
import { useContentItems } from '@/state/contentStore'
import { useAssets } from '@/state/assetStore'
import { imageQueue, requiredImageGaps } from '@/lib/imageQueue'
import { pilotReadout, type ReadoutQuestion, type Verdict } from '@/lib/metrics/readout'
import { pipelineCounts, staleInReview } from '@/lib/metrics/content'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { tracking } from '@/data/tracking'
import { trackingFor } from '@/lib/metrics/tracking'
import { plural } from '@/lib/plain'
import { activeUsersIn, dauSeries } from '@/lib/metrics/users'
import { rangeLength } from '@/lib/metrics/window'
import { LineChart } from '@/components/chart/LineChart'
import { Donut } from '@/components/chart/Donut'
import { activeBreakdown } from '@/lib/metrics/traffic'
import { entryPoints } from '@/lib/metrics/engagement'
import { AnimatedFigure } from '@/components/chart/AnimatedFigure'
import { DeltaChip } from '@/components/chart/StatTile'
import { WaitingStrip, type Attention } from '@/screens/overview/WaitingStrip'
import { pageViews } from '@/data/pages'
import { journeysOf, visitFunnel } from '@/lib/metrics/journeys'
import { pageViewsFor, staysIn } from '@/lib/metrics/pages'
import { fmtCount, fmtPct } from '@/components/chart/primitives'
import { ChartFrame, shortDate, ORANGE_ANALYTICS_PALETTE } from '@/components/chart/primitives'
import { FilterBar } from '@/components/chart/FilterBar'
import { DemoAnalytics } from '@/components/chart/DashboardHighlights'
import { KIND_ROUTE } from '@/lib/contentDisplay'
import { contentLeaders, largestVisitDrop, registeredThrough } from '@/lib/metrics/analyticsHighlights'

/**
 * §7.1 A-02 — the overview, written for someone who is not an analyst.
 *
 * Simplified 2026-11-01 after the client said the read-out was too much. It
 * now reads top to bottom as four plain questions:
 *
 * 1. is it going well? — one sentence;
 * 2. what is waiting for me? — a count and a button each;
 * 3. how are people using the app? — four figures, no targets or jargon;
 * 4. what is in the library, and how has usage moved?
 *
 * Every figure still comes from `lib/metrics`, so nothing here can disagree
 * with the detail pages. Acquisition, activation, app usage and tracking are
 * intentionally kept together on People rather than repeated here.
 */

/** The four signs shown, in order, with the plain words the client sees. */
const SIGNS: Record<
  string,
  { title: string; caption: (q: ReadoutQuestion, days: number) => string; help: string }
> = {
  showUp: {
    title: 'People using the app',
    caption: (_q, days) => `in the last ${days} days`,
    help: 'Different people who opened the app.',
  },
  setUp: {
    title: 'Finished setting up',
    caption: () => 'of registered profiles · all time',
    help: 'The first questions people answer when they join.',
  },
  comeBack: {
    title: 'Coming back',
    caption: () => 'return the next week · complete cohorts',
    help: 'A good sign that the app is useful.',
  },
  track: {
    title: 'Logging activity',
    caption: () => 'of active people logged an entry',
    help: 'Logging is the habit the app is built around.',
  },
}

const PLAIN_VERDICT: Record<Verdict, { label: string; icon: keyof typeof AppIcons; tone: string }> = {
  good: { label: 'Going well', icon: 'done', tone: 'bg-positive text-positive-ink' },
  watch: {
    label: 'Keep an eye on it',
    icon: 'info',
    tone: 'bg-status-review-fill text-status-review-text',
  },
  act: { label: 'Needs help', icon: 'alert', tone: 'bg-error-red/10 text-error-red' },
}

function PlainVerdict({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) {
    return <span className="text-[12px] font-semibold text-text-tertiary">Not enough data yet</span>
  }
  const v = PLAIN_VERDICT[verdict]
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
        v.tone,
      )}
    >
      <HugeiconsIcon icon={AppIcons[v.icon]} size={13} strokeWidth={1.8} aria-hidden />
      {v.label}
    </span>
  )
}

/** Local catalogue categories partition the published item set, so a single
 * composition ring is more honest and compact than three unrelated meters. */
function LibraryComposition({ live }: {
  live: { recipes: number; hacks: number; restaurants: number }
}) {
  const values = [
    { label: 'Recipes', n: live.recipes, color: 'var(--color-primary)' },
    { label: 'Fast hacks', n: live.hacks, color: 'var(--color-accent)' },
    { label: 'Restaurants', n: live.restaurants, color: '#5D89C6' },
  ]
  const sum = values.reduce((total,row)=>total+row.n,0)
  let offset = 0
  return <Panel as="section" padding="none" aria-label="Your library" className="min-w-0 border border-border-default p-4 shadow-none sm:p-5">
    <div className="flex items-start justify-between gap-2"><div><h2 className="text-base font-semibold text-brand-navy">What is in the app</h2><p className="mt-0.5 text-xs text-text-secondary">Published in this browser</p></div><Link to="/content" aria-label="Open the catalogue" className="rounded-full p-1.5 text-primary hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus"><HugeiconsIcon icon={AppIcons.next} size={16} strokeWidth={1.8} aria-hidden/></Link></div>
    <div className="mt-3 grid grid-cols-[92px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
      <div className="relative aspect-square" aria-hidden><svg viewBox="0 0 100 100" className="size-full -rotate-90"><circle cx="50" cy="50" r="39" fill="none" stroke="var(--color-background-warm)" strokeWidth="15" />{values.map(row=>{const share=sum?row.n/sum*100:0;const start=offset;offset+=share;return <circle key={row.label} data-library-segment data-value={row.n} data-share={share} cx="50" cy="50" r="39" pathLength="100" fill="none" stroke={row.color} strokeWidth="15" strokeDasharray={`${share} ${100-share}`} strokeDashoffset={-start} opacity={share>0?1:0}/>})}</svg><span className="absolute inset-0 flex flex-col items-center justify-center leading-none"><strong className="text-[21px] font-semibold tabular-nums text-brand-navy">{fmtCount(sum)}</strong><span className="mt-0.5 text-[10px] text-text-secondary">total</span></span></div>
      <span className="sr-only">Published total: {fmtCount(sum)}</span><dl className="grid min-w-0 gap-2">{values.map(row=><div key={row.label} className="flex min-w-0 items-center gap-1.5 text-[12px]"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{backgroundColor:row.color}}/><dt className="min-w-0 flex-1 text-text-secondary">{row.label}</dt><dd className="font-semibold tabular-nums text-brand-navy">{fmtCount(row.n)}</dd></div>)}</dl>
    </div>
    <p className="mt-4 border-t border-border-divider pt-2.5 text-xs text-text-secondary">Published recipes, Fast Hacks and restaurants.</p>
  </Panel>
}

function OverviewContentLeaders({ data }: { data: ReturnType<typeof contentLeaders> }) {
  const rows = [
    {label:'Most opened recipe', title:data.recipe?.title, views:data.recipe?.views, href:data.recipe ? `/content/${KIND_ROUTE.recipe}/${data.recipe.id}` : null},
    {label:'Most opened fast hack', title:data.hack?.title, views:data.hack?.views, href:data.hack ? `/content/${KIND_ROUTE.hack}/${data.hack.id}` : null},
    {label:'Top restaurant by hack opens', title:data.restaurant?.name, views:data.restaurant?.views, href:null},
  ]
  return <Panel as="section" padding="none" aria-label="Most used content" className="min-w-0 border border-border-default p-4 shadow-none sm:p-5 "><div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-brand-navy">Most used content</h2><Link to="/performance" aria-label="Content analytics" className="rounded-full p-1.5 text-primary hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus"><HugeiconsIcon icon={AppIcons.next} size={16} strokeWidth={1.8} aria-hidden/></Link></div><div className="mt-1 divide-y divide-border-divider">{rows.map(row=><div key={row.label} className="flex min-w-0 items-center justify-between gap-2 py-2"><div className="min-w-0"><h3 className="text-[10px] font-medium text-text-secondary">{row.label}</h3><div className="mt-0.5 break-words text-[12px] font-semibold leading-snug text-brand-navy">{row.href ? <Link to={row.href} className="underline-offset-2 hover:underline focus-visible:underline">{row.title}</Link> : row.title || 'No opens yet'}</div></div>{row.title && <div className="shrink-0 text-right"><div className="text-[15px] font-semibold leading-tight tabular-nums text-brand-navy">{fmtCount(row.views??0)}</div><span className="text-[10px] text-text-secondary">opens</span></div>}</div>)}</div></Panel>
}

export function Overview() {
  const items = useContentItems()
  const assets = useAssets()
  const filters = useFilters()
  const range = filters.range
  const days = rangeLength(range)
  /** Narrowed once; a cut applied on any analytics page is reflected here. */
  const pop = useMemo(() => filterPopulation(population, filters), [filters])

  const imageGaps = useMemo(() => requiredImageGaps(imageQueue(items, assets)), [items, assets])
  const track = useMemo(() => trackingFor(tracking, pop), [pop])
  const readout = useMemo(
    () => pilotReadout(pop, items, range, imageGaps, track),
    [pop, items, range, imageGaps, track],
  )
  const active = useMemo(() => dauSeries(pop, range), [pop, range])
  const activePrev = useMemo(() => dauSeries(pop, range, 1), [pop, range])
  const activeNow = useMemo(() => activeUsersIn(pop, range, 0), [pop, range])

  const pipeline = useMemo(() => pipelineCounts(items), [items])
  const stale = useMemo(() => staleInReview(items).length, [items])
  const emptySearches = useMemo(() => zeroResultSearches(pop, range), [pop, range])
  const emptyTotal = emptySearches.reduce((s, x) => s + x.value, 0)

  const live = useMemo(() => {
    const published = items.filter((i) => i.status === 'published')
    return {
      recipes: published.filter((i) => i.kind === 'recipe').length,
      hacks: published.filter((i) => i.kind === 'hack').length,
      restaurants: published.filter((i) => i.kind === 'restaurant').length,
    }
  }, [items])

  const signs = readout.questions.filter((q) => q.key in SIGNS).map(q=>q.key === 'setUp' && pop.users.length === 0 ? {...q,value:'—',verdict:null,delta:null} : q)
  const activeSign = signs.find(q=>q.key === 'showUp')
  const engagementSigns = signs.filter(q=>q.key !== 'showUp')
  const act = signs.filter((q) => q.verdict === 'act').length
  const watch = signs.filter((q) => q.verdict === 'watch').length

  const attention = ([
    {
      key: 'review',
      count: pipeline.in_review,
      label: plural(pipeline.in_review, 'item') + ' to review',
      detail:
        stale > 0
          ? `${stale} waiting over 3 days`
          : 'Approval pending',
      href: '/review',
      cta: 'Review them',
      icon: 'reviewQueue',
      urgent: stale > 0,
    },
    {
      key: 'images',
      count: imageGaps,
      label: plural(imageGaps, 'item') + ' missing a photo',
      detail: 'Required before publishing',
      href: '/media/queue',
      cta: 'Add photos',
      icon: 'media',
    },
    {
      key: 'searches',
      count: emptyTotal,
      label: plural(emptyTotal, 'search', 'searches') + ' found nothing',
      detail: emptySearches[0]
        ? `Top request: ${emptySearches[0].label}`
        : 'Nothing people looked for went unanswered.',
      href: emptySearches[0]
        ? `/content/hacks/new?title=${encodeURIComponent(emptySearches[0].label)}`
        : '/performance',
      cta: emptySearches[0] ? 'Write it' : 'See content',
      icon: 'hack',
    },
  ] satisfies Attention[]).filter((a) => a.count > 0)

  const headline =
    act > 0
      ? 'Some things need your attention'
      : watch > 0
        ? 'Mostly on track'
        : signs.every((sign) => sign.verdict === null)
          ? 'Not enough data yet for these dates'
          : 'ForkThis is going well'
  const views = useMemo(() => pageViewsFor(pageViews, pop), [pop])
  const stays = useMemo(() => staysIn(pop, views, range), [pop, views, range])
  const funnel = useMemo(() => visitFunnel(pop, journeysOf(stays)), [pop, stays])
  const drop = largestVisitDrop(funnel)
  const leaders = useMemo(() => contentLeaders(pop, items.filter(i => i.status === 'published'), range), [pop, items, range])
  const total = registeredThrough(pop, range)
  const audienceMix = useMemo(() => activeBreakdown(pop, range), [pop, range])
  const mix = [{label:'New in period',value:audienceMix.newlyJoined},{label:'Returning',value:audienceMix.returning}]
  const entries = useMemo(() => entryPoints(pop, range), [pop, range])
  const entryTail = entries.slice(3).reduce((sum,row)=>sum+row.value,0)
  const entrySlices = [...entries.slice(0,3), ...(entryTail ? [{label:'Other sources',value:entryTail,colorIndex:ORANGE_ANALYTICS_PALETTE.length}] : [])]

  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<number | undefined>(undefined)
  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(readout.summary)
      setCopied('copied')
    } catch {
      // Clipboard access can be refused (insecure context, permissions).
      // Say so rather than pretending.
      setCopied('failed')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied('idle'), 2500)
  }

  const hasReadout = signs.some(sign => sign.verdict !== null)
  const healthTone = !hasReadout ? 'bg-background-warm text-text-secondary' : act > 0 ? 'bg-error-red/10 text-error-red' : watch > 0 ? 'bg-status-review-fill text-status-review-text' : 'bg-positive text-positive-ink'

  return (
    <div className="analytics-page min-w-0 space-y-6">
      {/* The title and the filters share one row, so the figures start straight away. */}
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">Overview</h1>
          <span className={clsx('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold', healthTone)}>
            <HugeiconsIcon icon={AppIcons[!hasReadout ? 'info' : act > 0 ? 'alert' : watch > 0 ? 'info' : 'done']} size={14} strokeWidth={1.8} aria-hidden/>
            {headline}
          </span>
        </div>
        <FilterBar compact families={['audience']} />
      </header>

      <Panel as="section" padding="none" aria-label="Overview headline metrics" className="grid min-w-0 grid-cols-2 overflow-hidden border border-border-default shadow-none md:grid-cols-3">
        <Link to="/users" className="min-w-0 p-3 text-left outline-none hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus sm:p-5"><h2 className="text-[12px] font-medium text-text-secondary">Total users</h2><AnimatedFigure text={fmtCount(total)} className="mt-2 block text-[30px] font-semibold sm:text-[34px] leading-none tracking-[-.04em] tabular-nums text-brand-navy"/><p className="mt-1.5 text-xs text-text-secondary">Registered through period end</p></Link>
        <section aria-label="People using the app" className="min-w-0 border-l border-border-divider p-3 sm:p-5"><Link to="/users" className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus"><h2 className="text-[12px] font-medium text-text-secondary">Active people</h2><AnimatedFigure text={fmtCount(activeNow)} className="mt-2 block text-[30px] font-semibold sm:text-[34px] leading-none tracking-[-.04em] tabular-nums text-brand-navy"/><p className="mt-1.5 text-xs text-text-secondary">{days}-day unique visitors</p></Link><div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]"><PlainVerdict verdict={activeSign?.verdict??null}/>{activeSign?.delta!=null && <DeltaChip delta={activeSign.delta} label="vs before"/>}</div></section>
        <section aria-label="Biggest drop-off" className="col-span-2 min-w-0 border-t border-border-divider p-3 sm:p-5 md:col-span-1 md:border-l md:border-t-0"><h2 className="text-[12px] font-medium text-text-secondary">Biggest drop-off</h2>{drop?<div className="mt-2 flex items-center gap-3 md:block"><strong className="shrink-0 text-[30px] font-semibold sm:text-[34px] leading-none tracking-[-.04em] tabular-nums text-brand-navy">{fmtPct(drop.pct,0)}</strong><div><p className="text-[12px] font-semibold leading-tight text-brand-navy md:mt-1.5">Before: {drop.to}</p><p className="mt-0.5 text-xs text-text-secondary">{fmtCount(drop.lost)} of {fmtCount(drop.eligible)} visits reaching “{drop.from}” did not reach this stage.</p></div></div>:<p className="mt-2 text-[12px] text-text-secondary">No comparable drop-off</p>}</section>
      </Panel>

      <section aria-labelledby="activity-heading" className="space-y-3"><h2 id="activity-heading" className="text-[19px] font-bold text-brand-navy">Activity and conversion</h2>
      <div data-overview-row="activity" className="grid min-w-0 items-stretch gap-4 md:grid-cols-2">
        <ChartFrame title="Daily active people" emphasis="lead" note="Daily unique people, with an optional previous-period comparison." table={{ headers:['Date','Active people','Period before'], rows:active.map((d,i)=>[shortDate(d.date),d.value,activePrev[i]?.value??'—']) }}><LineChart palette={ORANGE_ANALYTICS_PALETTE} height={185} series={[{label:'This period',points:active},{label:'Period before',points:activePrev,baseline:true}]}/></ChartFrame>
        <ChartFrame title="From opening the app to saving a dish" emphasis="lead" note={funnel[0]?.reached ? `Share of ${fmtCount(funnel[0].reached)} visits; each stage counts visits with the prior recorded activity. Event order and same-dish matching are not implied.` : 'No visits in this period.'} table={{headers:['Stage','Visits','Of all visits','Drop-off from prior'],rows:funnel.map(step=>[step.label,step.reached,fmtPct(step.reachedPct,1),step.dropOffPct===null?'—':fmtPct(step.dropOffPct,1)])}}>
          {funnel[0]?.reached ? <div className="flex min-h-[185px] flex-col justify-center">
            <ol aria-label="Visit funnel stages" className="mx-auto grid w-full max-w-[30rem] grid-cols-4 items-end gap-2 sm:gap-4">{funnel.map(step=><li key={step.label} className="flex min-w-0 flex-col items-center text-center"><span className="mb-1 text-[13px] font-bold tabular-nums text-brand-navy">{fmtCount(step.reached)}</span><span className="mb-1 text-[11px] tabular-nums text-text-secondary">{fmtPct(step.reachedPct,0)}</span><span className="flex h-[106px] w-full items-end justify-center border-b border-border-divider" aria-hidden><span className="block w-full max-w-[48px] rounded-t-md bg-accent" style={{height:`${step.reachedPct}%`}}/></span><span className="mt-1 min-h-10 break-words text-[11px] font-medium leading-tight text-text-secondary">{step.label}</span></li>)}</ol>
          </div> : <p className="py-10 text-sm text-text-secondary">No visits match the selected dates.</p>}
        </ChartFrame>
      </div>
      <div className="grid min-w-0 items-stretch gap-4 md:grid-cols-2">
        <ChartFrame title="New and returning active people" note="Distinct people active in the selected period, split by signup inside or before it." table={{headers:['Active people','Count'],rows:mix.map(row=>[row.label,row.value])}}>
          <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={mix} totalLabel="people" />
        </ChartFrame>
        <ChartFrame title="Where visits begin" note="Recorded traffic sources for visits in the selected period; smaller sources grouped as Other." table={{headers:['Source','Visits'],rows:entries.map(row=>[row.label,row.value])}}>
          <Donut palette={ORANGE_ANALYTICS_PALETTE} slices={entrySlices} totalLabel="visits" />
        </ChartFrame>
      </div>
      </section>

      <section className="space-y-3" aria-labelledby="attention-heading"><h2 id="attention-heading" className="text-[19px] font-bold text-brand-navy">Engagement & actions</h2><div data-overview-row="actions" className="grid min-w-0 items-stretch gap-4 md:grid-cols-2">
        <Panel as="section" padding="none" aria-label="Engagement signals" className="min-w-0 border border-border-default p-4 shadow-none sm:p-5"><div className="flex items-center justify-between gap-2"><h2 className="text-base font-semibold text-brand-navy">Engagement signals</h2><Link to="/users" aria-label="View people analytics" className="rounded-full p-1.5 text-primary hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-focus"><HugeiconsIcon icon={AppIcons.next} size={16} strokeWidth={1.8} aria-hidden/></Link></div><div className="mt-1 divide-y divide-border-divider">{engagementSigns.map(q=>{const sign=SIGNS[q.key];return <section key={q.key} aria-label={sign.title} className="flex min-w-0 items-start justify-between gap-3 py-3"><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold leading-tight text-brand-navy">{sign.title}</h3><p className="mt-0.5 text-xs text-text-secondary">{sign.caption(q,days)}</p><div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]"><PlainVerdict verdict={q.verdict}/>{q.delta!==null && <DeltaChip delta={q.delta} label="vs before"/>}</div></div><AnimatedFigure text={q.value} className="shrink-0 text-[25px] font-semibold leading-none tracking-[-.04em] tabular-nums text-brand-navy"/></section>})}</div></Panel>
        <div className="flex min-w-0 flex-col gap-3"><WaitingStrip items={attention}/><Panel as="section" padding="none" aria-label="Content workflow" className="min-w-0 flex-1 border border-border-default p-4 shadow-none"><div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-base font-semibold text-brand-navy">Content workflow</h3><span className="text-xs text-text-secondary">Local catalogue</span></div><div className="grid grid-cols-3 gap-2">{[{label:'Draft',count:pipeline.draft,to:'/content'},{label:'In review',count:pipeline.in_review,to:'/review'},{label:'Ready to publish',count:pipeline.approved,to:'/review?stage=publish'}].map(row=><Link key={row.label} to={row.to} className="min-w-0 rounded-lg bg-background-warm p-2.5 focus-visible:ring-2 focus-visible:ring-focus hover:bg-primary-soft"><p className="text-lg font-bold tabular-nums text-brand-navy">{fmtCount(row.count)}</p><p className="mt-0.5 text-[11px] leading-snug text-text-secondary">{row.label}</p></Link>)}</div>{pipeline.unpublished>0&&<p className="mt-2 text-xs text-text-secondary">{fmtCount(pipeline.unpublished)} unpublished items are also retained.</p>}</Panel></div>
      </div></section>
      <section aria-labelledby="library-heading" className="space-y-3"><h2 id="library-heading" className="text-[19px] font-bold text-brand-navy">Library performance</h2><div data-overview-row="library" className="grid min-w-0 items-stretch gap-4 md:grid-cols-2">
        <LibraryComposition live={live}/><OverviewContentLeaders data={leaders}/>
      </div></section>

      <div className="flex flex-wrap items-center gap-3 border-t border-border-divider pt-4">
        <Button
          variant="ghost"
          size="sm"
          icon={copied === 'copied' ? 'check' : undefined}
          onClick={() => void copySummary()}
        >
          <span key={copied} className={copied === 'idle' ? '' : 'animate-pop'}>
            {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy blocked' : 'Copy this summary as text'}
          </span>
        </Button>
        <LiveMessage as="span" role="status" className="sr-only">
          {copied === 'copied' ? 'Summary copied' : copied === 'failed' ? 'Could not copy' : ''}
        </LiveMessage>
      </div>
      <DemoAnalytics />
    </div>
  )
}
