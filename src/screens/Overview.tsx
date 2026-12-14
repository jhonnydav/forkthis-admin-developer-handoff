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
import { pipelineCounts, staleInReview, topContent } from '@/lib/metrics/content'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { tracking } from '@/data/tracking'
import { trackingFor } from '@/lib/metrics/tracking'
import { trendSentence, plural } from '@/lib/plain'
import { activeUsersIn, dauSeries, newSignups } from '@/lib/metrics/users'
import { delta, rangeLength } from '@/lib/metrics/window'
import { LineChart } from '@/components/chart/LineChart'
import { AnimatedFigure } from '@/components/chart/AnimatedFigure'
import { DeltaChip } from '@/components/chart/StatTile'
import { WaitingStrip, type Attention } from '@/screens/overview/WaitingStrip'
import { AreaCard } from '@/screens/overview/AreaCard'
import { pageViews } from '@/data/pages'
import { acquisitionRows, contentReach } from '@/lib/metrics/acquisition'
import { journeysOf, visitFunnel } from '@/lib/metrics/journeys'
import { pageViewsFor, staysIn } from '@/lib/metrics/pages'
import { unseenLiveItems } from '@/lib/metrics/readout'
import { zeroResultRate } from '@/lib/metrics/ai'
import { fmtCount, fmtPct } from '@/components/chart/primitives'
import { ChartFrame, shortDate } from '@/components/chart/primitives'
import { FilterBar } from '@/components/chart/FilterBar'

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
    caption: () => 'of new people complete the sign-up questions',
    help: 'The first questions people answer when they join.',
  },
  comeBack: {
    title: 'Coming back',
    caption: () => 'return the week after they join',
    help: 'A good sign that the app is useful.',
  },
  track: {
    title: 'Logging their food',
    caption: () => 'of active people log what they eat',
    help: 'Logging is the habit the app is built around.',
  },
}

const PLAIN_VERDICT: Record<Verdict, { label: string; glyph: string; tone: string }> = {
  good: { label: 'Going well', glyph: '✓', tone: 'bg-positive-ink/10 text-positive-ink' },
  watch: {
    label: 'Keep an eye on it',
    glyph: '●',
    tone: 'bg-status-review-fill text-status-review-text',
  },
  act: { label: 'Needs help', glyph: '!', tone: 'bg-error-red/10 text-error-red' },
}

function PlainVerdict({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) {
    return <span className="text-[12px] font-semibold text-text-tertiary">Not enough data yet</span>
  }
  const v = PLAIN_VERDICT[verdict]
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold',
        v.tone,
      )}
    >
      <span aria-hidden>{v.glyph}</span>
      {v.label}
    </span>
  )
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

  const signs = readout.questions.filter((q) => q.key in SIGNS)
  const act = signs.filter((q) => q.verdict === 'act').length
  const watch = signs.filter((q) => q.verdict === 'watch').length

  const attention = ([
    {
      key: 'review',
      count: pipeline.in_review,
      label: plural(pipeline.in_review, 'item') + ' to review',
      detail:
        stale > 0
          ? `${stale} ${stale === 1 ? 'has' : 'have'} been waiting more than 3 days.`
          : 'New recipes and hacks waiting for your OK.',
      href: '/review',
      cta: 'Review them',
      icon: 'reviewQueue',
      urgent: stale > 0,
    },
    {
      key: 'images',
      count: imageGaps,
      label: plural(imageGaps, 'item') + ' missing a photo',
      detail: 'These cannot go live until they have an image.',
      href: '/media/queue',
      cta: 'Add photos',
      icon: 'media',
    },
    {
      key: 'searches',
      count: emptyTotal,
      label: plural(emptyTotal, 'search', 'searches') + ' found nothing',
      detail: emptySearches[0]
        ? `People most wanted “${emptySearches[0].label}”. Writing it would help.`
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
  const sources = useMemo(() => acquisitionRows(pop, views, range, 'source'), [pop, views, range])
  const reach = useMemo(() => contentReach(pop, range), [pop, range])
  const signupsNow = newSignups(pop, range)
  const worstStep = funnel.reduce<(typeof funnel)[number] | null>(
    (acc, step) => (step.dropOffPct !== null && step.dropOffPct > (acc?.dropOffPct ?? -1) ? step : acc),
    null,
  )
  const topSource = sources[0]
  const neverOpened = unseenLiveItems(pop, items, range)
  const emptyRate = zeroResultRate(pop, range)
  const dishOpens = reach.reduce((n, r) => n + r.views, 0)
  const topRecipe = useMemo(() => topContent(pop, items.filter((i) => i.kind === 'recipe' && i.status === 'published'), range, 'views', 1)[0], [pop, items, range])
  const topHack = useMemo(() => topContent(pop, items.filter((i) => i.kind === 'hack' && i.status === 'published'), range, 'views', 1)[0], [pop, items, range])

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

  const healthTone =
    act > 0 ? 'bg-error-red/10 text-error-red' : watch > 0 ? 'bg-status-review-fill text-status-review-text' : 'bg-positive text-positive-ink'

  return (
    <div>
      {/* The title and the filters share one row, so the figures start straight away. */}
      <header className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] font-medium leading-tight tracking-[-0.045em] text-brand-navy">Overview</h1>
          <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold', healthTone)}>
            <span aria-hidden>{act > 0 ? '!' : watch > 0 ? '●' : '✓'}</span>
            {headline}
          </span>
        </div>
        <FilterBar compact families={['audience']} />
      </header>

      <WaitingStrip items={attention} />

      <h2 className="sr-only">How people are using the app</h2>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {signs.map((q, i) => {
          const sign = SIGNS[q.key]
          return (
            <Panel
              key={q.key}
              as="section"
              aria-label={sign.title}
              padding="md"
              style={{ animationDelay: `${i * 60}ms` }}
              className="flex animate-fade-up flex-col"
            >
              <h3 className="text-[12px] font-semibold text-text-secondary">{sign.title}</h3>
              <p className="mt-1.5 flex items-baseline gap-2">
                <AnimatedFigure
                  text={q.value}
                  className="text-[32px] font-extrabold leading-none tracking-[-0.03em] text-brand-navy tabular-nums"
                />
              </p>
              <p className="mt-1 text-[12px] leading-snug text-text-secondary">{sign.caption(q, days)}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <PlainVerdict verdict={q.verdict} />
                {q.delta !== null && <DeltaChip delta={q.delta} label="vs before" />}
              </div>
            </Panel>
          )
        })}
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartFrame
            title="People using the app each day"
            emphasis="lead"
            takeaway={trendSentence('People using the app', delta(activeNow, activeUsersIn(pop, range, 1)), days)}
            table={{
              headers: ['Date', 'Active people', 'Period before'],
              rows: active.map((d, i) => [shortDate(d.date), d.value, activePrev[i]?.value ?? '—']),
            }}
          >
            <LineChart
              series={[
                { label: 'This period', points: active },
                { label: 'Period before', points: activePrev, baseline: true },
              ]}
            />
          </ChartFrame>
        </div>

        <Panel as="section" padding="lg" aria-label="Your library" className="flex flex-col">
          <h2 className="text-[16px] font-bold tracking-[-0.02em] text-brand-navy">What is in the app</h2>
          <p className="mb-3 mt-0.5 text-[12px] text-text-secondary">Published in this browser.</p>
          <dl className="flex flex-col divide-y divide-border-divider">
            {[
              { label: 'Recipes', n: live.recipes, icon: 'recipe' as const },
              { label: 'Fast hacks', n: live.hacks, icon: 'hack' as const },
              { label: 'Restaurants', n: live.restaurants, icon: 'restaurant' as const },
            ].map((r) => (
              <div key={r.label} className="flex items-center gap-3 py-2.5 first:pt-0">
                <HugeiconsIcon icon={AppIcons[r.icon]} size={18} strokeWidth={1.8} className="text-text-secondary" />
                <dt className="flex-1 text-[14px] text-text-primary">{r.label}</dt>
                <dd className="text-[20px] font-bold tabular-nums text-brand-navy">{r.n}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 rounded-lg bg-background-warm px-3 py-2 text-[12px] leading-relaxed text-text-secondary">
            {pipeline.draft} {pipeline.draft === 1 ? 'draft' : 'drafts'} in progress, {pipeline.approved} approved and ready to publish.
          </p>
          <Link
            to="/content/recipes"
            className="mt-3 inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
          >
            Open the catalogue <span aria-hidden>→</span>
          </Link>
        </Panel>
      </div>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-brand-navy">The detail behind these figures</h2>
        <p className="text-[13px] text-text-secondary">Each card opens the full analysis.</p>
      </div>
      <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AreaCard
          title="People"
          icon="usersGrowth"
          to="/users"
          linkLabel="Open People"
          headline={
            topSource
              ? `${fmtCount(activeNow)} people used the app. Most visits came from ${topSource.label}${worstStep ? `, and the biggest drop is before “${worstStep.label}”.` : '.'}`
              : `${fmtCount(activeNow)} people used the app in the last ${days} days.`
          }
          trend={active}
          trendLabel={`Daily, last ${days} days`}
          metrics={[
            { label: 'Active people', value: fmtCount(activeNow), delta: delta(activeNow, activeUsersIn(pop, range, 1)) },
            { label: 'New people', value: fmtCount(signupsNow), delta: delta(signupsNow, newSignups(pop, range, 1)) },
            { label: 'Visits', value: fmtCount(stays.length > 0 ? new Set(stays.map((x) => x.sessionId)).size : 0) },
          ]}
          highlights={[
            ...(topSource
              ? [{ label: `${topSource.label} brings the most visits`, detail: `${fmtPct(topSource.sessionShare, 0)} of all visits. See which sources lead to a saved dish.`, to: '/users' }]
              : []),
            ...(worstStep
              ? [{ label: `${fmtPct(worstStep.dropOffPct ?? 0, 0)} stop before “${worstStep.label}”`, detail: 'The biggest drop in a visit. Check what comes just before it.', to: '/users' }]
              : []),
            { label: 'Who they are and what they log', detail: 'Countries, devices, goals and the meals people record.', to: '/users' },
          ]}
        />
        <AreaCard
          title="Content"
          icon="contentPerformance"
          to="/performance"
          linkLabel="Open Content analytics"
          headline={
            reach.every((r) => r.saveRatePct !== null)
              ? `${fmtPct(reach[0].saveRatePct ?? 0, 0)} of people who open a recipe save one, and ${fmtPct(reach[1].saveRatePct ?? 0, 0)} for fast hacks.`
              : 'Which recipes and fast hacks people open, save and look for.'
          }
          metrics={[
            { label: 'Live in the app', value: fmtCount(live.recipes + live.hacks) },
            { label: 'Dish opens', value: fmtCount(dishOpens) },
            { label: 'Searches with no result', value: fmtPct(emptyRate, 0) },
          ]}
          highlights={[
            ...(topRecipe ? [{ label: `${topRecipe.title} leads recipes`, detail: `${fmtCount(topRecipe.views)} opens. See what it has that others lack.`, to: '/performance' }] : []),
            ...(topHack ? [{ label: `${topHack.title} leads fast hacks`, detail: `${fmtCount(topHack.views)} opens in this period.`, to: '/performance' }] : []),
            neverOpened > 0
              ? { label: `${fmtCount(neverOpened)} live items were never opened`, detail: 'Check their photo and title, or retire them.', to: '/performance' }
              : emptySearches[0]
                ? { label: `People searched “${emptySearches[0].label}”`, detail: 'Nothing matched. Writing it would answer a real request.', to: `/content/hacks/new?title=${encodeURIComponent(emptySearches[0].label)}` }
                : { label: 'Nothing is going unanswered', detail: 'Every search found something.', to: '/performance' },
          ]}
        />
      </div>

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
    </div>
  )
}
