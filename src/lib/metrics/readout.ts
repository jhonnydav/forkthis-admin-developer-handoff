import type { Population } from '@/models/population'
import type { ContentItem } from '@/models/content'
import {
  activationFunnel,
  activeUsersIn,
  cohortAverage,
  newSignups,
  retentionCohorts,
  stickiness,
  type CohortRow,
} from '@/lib/metrics/users'
import { onboardingCompletionPct, onboardingFunnel } from '@/lib/metrics/engagement'
import { pipelineCounts, staleInReview } from '@/lib/metrics/content'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { logsPerTrackerPerWeek, trackingRate } from '@/lib/metrics/tracking'
import type { Tracking } from '@/models/tracking'
import { delta, rangeLength, withinWindow, type Range, type Slice } from '@/lib/metrics/window'

/**
 * The pilot read-out (2026-10-30).
 *
 * Overview used to be six tiles plus two charts that answered "how is each
 * number moving". The person reading it for the client has a different
 * question: **is the pilot working, and what do we do next?** This module
 * answers it in four plain questions, each with one number, a verdict, and
 * the target the verdict was judged against — then ranks what to do.
 *
 * Like the rest of the console it composes the same metric functions the
 * detail pages use and computes nothing of its own beyond the ratios named
 * here, so a read-out figure cannot drift from the page behind it.
 */

/** `good` clears the target, `act` is clearly short of it, `watch` is between. */
export type Verdict = 'good' | 'watch' | 'act'

export const VERDICT_LABEL: Record<Verdict, string> = {
  good: 'On track',
  watch: 'Watch',
  act: 'Needs attention',
}

/**
 * Pilot targets.
 *
 * **These are working assumptions, not client-agreed numbers.** They are
 * written down in one place so that agreeing real ones with the client is a
 * one-line change, and the read-out prints each target beside its figure so
 * nobody mistakes a threshold for a fact about the product. `good` is the
 * value at or above which a figure is on track; `act` is the value below
 * which it needs attention.
 */
export const PILOT_TARGETS = {
  /** Change in active users against the previous period, in percent. */
  activeGrowth: { good: 0, act: -10 },
  /** Share of signups who finish the onboarding questionnaire. */
  onboarding: { good: 60, act: 40 },
  /** Share of a signup cohort active again in their second week. */
  weekOneRetention: { good: 30, act: 15 },
  /** Saves as a share of content views — the intent signal. */
  saveRate: { good: 25, act: 10 },
  /** Share of active people who log anything: the habit the app is built on. */
  logging: { good: 50, act: 25 },
} as const

export function verdictFor(
  value: number | null,
  band: { good: number; act: number },
): Verdict | null {
  if (value === null) return null
  if (value >= band.good) return 'good'
  if (value < band.act) return 'act'
  return 'watch'
}

export type ReadoutQuestion = {
  key: 'showUp' | 'setUp' | 'comeBack' | 'track' | 'content'
  question: string
  /** The one figure, already formatted. */
  value: string
  /** What the figure is a figure of. */
  valueLabel: string
  verdict: Verdict | null
  /** The target it was judged against, in words. */
  target: string
  /** One supporting fact, so the number is not alone. */
  detail: string
  /** Change against the previous period, when one exists. */
  delta: number | null
  href: string
  linkLabel: string
}

export type NextAction = {
  key: string
  text: string
  href: string
  /** Lower is more urgent. */
  rank: number
}

export type Readout = {
  questions: ReadoutQuestion[]
  actions: NextAction[]
  /** Plain text for pasting into an email to the client. */
  summary: string
}

const pct = (n: number, dp = 0) => `${n.toFixed(dp)}%`

/** Saves as a share of views inside the window; null with no views. */
export function saveRate(p: Population, range: Range, back = 0): number | null {
  let views = 0
  let saves = 0
  for (const e of p.events) {
    if (!withinWindow(e.at, range, back)) continue
    if (e.kind === 'view') views++
    else if (e.kind === 'save') saves++
  }
  return views === 0 ? null : (saves / views) * 100
}

/** Second-week retention averaged over cohorts whose week 1 has completed. */
export function weekOneRetention(rows: CohortRow[]): number | null {
  return cohortAverage(rows, 2)[1]
}

/**
 * How long people stay: the share of a signup cohort active N weeks after
 * their signup week, averaged over cohorts whose week has completed. Weeks
 * with no completed cohort yet are left out rather than drawn as zero.
 */
export function retentionCurve(p: Population, weeks = 6): Slice[] {
  return cohortAverage(retentionCohorts(p, weeks), weeks).flatMap((v, i) =>
    v === null ? [] : [{ label: i === 0 ? 'Signup week' : `Week ${i}`, value: v }],
  )
}

/** Published items nobody viewed in the window — shelf space doing nothing. */
export function unseenLiveItems(p: Population, items: ContentItem[], range: Range): number {
  const seen = new Set<string>()
  for (const e of p.events) {
    if (e.kind === 'view' && e.contentId && withinWindow(e.at, range, 0)) seen.add(e.contentId)
  }
  return items.filter((i) => i.status === 'published' && i.kind !== 'restaurant' && !seen.has(i.id))
    .length
}

export function pilotReadout(
  p: Population,
  items: ContentItem[],
  range: Range,
  /** Items that have no usable image (see `lib/imageQueue.ts`). */
  imageGaps = 0,
  /** The web app's log and custom-recipe activity. Omitted, the read-out has
   * four questions; with it, five. */
  track?: Tracking,
): Readout {
  const days = rangeLength(range)
  const prevDays = `previous ${days} days`

  const active = activeUsersIn(p, range, 0)
  const activeDelta = delta(active, activeUsersIn(p, range, 1))
  const signups = newSignups(p, range)

  const onboarding = onboardingCompletionPct(p)
  const activated = activationFunnel(p).at(-1)?.reachedPct ?? 0

  const w1 = weekOneRetention(retentionCohorts(p))
  const sticky = stickiness(p)

  const rate = saveRate(p, range)
  const unseen = unseenLiveItems(p, items, range)
  const live = items.filter((i) => i.status === 'published' && i.kind !== 'restaurant').length

  const questions: ReadoutQuestion[] = [
    {
      key: 'showUp',
      question: 'Are people showing up?',
      value: active.toLocaleString(),
      valueLabel: `active users, last ${days} days`,
      verdict: verdictFor(activeDelta, PILOT_TARGETS.activeGrowth),
      target: `Target: not falling against the ${prevDays}`,
      detail: `${signups.toLocaleString()} new signups in the same window`,
      delta: activeDelta,
      href: '/users',
      linkLabel: 'People',
    },
    {
      key: 'setUp',
      question: 'Do they finish setting up?',
      value: pct(onboarding),
      valueLabel: 'finish onboarding',
      verdict: verdictFor(onboarding, PILOT_TARGETS.onboarding),
      target: `Target: ${PILOT_TARGETS.onboarding.good}% or more`,
      detail: `${pct(activated)} of all signups went on to save something`,
      delta: null,
      href: '/users',
      linkLabel: 'People',
    },
    {
      key: 'comeBack',
      question: 'Do they come back?',
      value: w1 === null ? '—' : pct(w1),
      valueLabel: 'active again the week after signup',
      verdict: verdictFor(w1, PILOT_TARGETS.weekOneRetention),
      target: `Target: ${PILOT_TARGETS.weekOneRetention.good}% or more`,
      detail: `${pct(sticky, 1)} of monthly users are active on a given day`,
      delta: null,
      href: '/users',
      linkLabel: 'People',
    },
    ...(track
      ? (() => {
          const logRate = trackingRate(p, track, range)
          const prevRate = trackingRate(p, track, range, 1)
          return [
            {
              key: 'track' as const,
              question: 'Do they log what they eat?',
              value: logRate === null ? '—' : pct(logRate),
              valueLabel: 'of active people log something',
              verdict: verdictFor(logRate, PILOT_TARGETS.logging),
              target: `Target: ${PILOT_TARGETS.logging.good}% or more`,
              detail: `${logsPerTrackerPerWeek(track, range).toFixed(1)} entries a week from each person who logs`,
              delta: logRate === null || prevRate === null ? null : delta(logRate, prevRate),
              href: '/users',
              linkLabel: 'People',
            },
          ]
        })()
      : []),
    {
      key: 'content',
      question: 'Is the content earning its place?',
      value: rate === null ? '—' : pct(rate),
      valueLabel: 'of views end in a save',
      verdict: verdictFor(rate, PILOT_TARGETS.saveRate),
      target: `Target: ${PILOT_TARGETS.saveRate.good}% or more`,
      detail:
        unseen === 0
          ? `All ${live} live items were viewed`
          : `${unseen} of ${live} live items had no views`,
      delta: null,
      href: '/performance',
      linkLabel: 'Content',
    },
  ]

  /* What to do next. Fixed urgency order rather than a score: the list is
   * short, and an unexplained score is the kind of number this console tries
   * not to ask anyone to trust. */
  const actions: NextAction[] = []

  const steps = onboardingFunnel(p)
  const worst = steps.reduce<(typeof steps)[number] | null>(
    (acc, s) => (s.dropOffPct !== null && s.dropOffPct > (acc?.dropOffPct ?? -1) ? s : acc),
    null,
  )
  if (worst && (worst.dropOffPct ?? 0) >= 10) {
    // The drop at a step is the loss on the way *into* it, so name both ends.
    const before = steps[steps.findIndex((s) => s.step === worst.step) - 1]
    const where = before
      ? `between “${before.label}” and “${worst.label}”`
      : `before “${worst.label}”`
    actions.push({
      key: 'onboarding',
      text: `Onboarding loses ${pct(worst.dropOffPct ?? 0, 1)} of people ${where} — the biggest single drop.`,
      href: '/users',
      rank: 1,
    })
  }

  const unanswered = zeroResultSearches(p, range)
  if (unanswered[0]) {
    const total = unanswered.reduce((s, x) => s + x.value, 0)
    actions.push({
      key: 'demand',
      text: `People searched for “${unanswered[0].label}” ${unanswered[0].value}× and found nothing (${total} empty searches in all). Write it.`,
      href: `/content/hacks/new?title=${encodeURIComponent(unanswered[0].label)}`,
      rank: 2,
    })
  }

  const pipeline = pipelineCounts(items)
  const stale = staleInReview(items).length
  if (pipeline.in_review > 0) {
    actions.push({
      key: 'review',
      text:
        stale > 0
          ? `${pipeline.in_review} items are waiting for review; ${stale} for more than 3 days.`
          : `${pipeline.in_review} items are waiting for review.`,
      href: '/review',
      rank: stale > 0 ? 2 : 3,
    })
  }

  if (imageGaps > 0) {
    const one = imageGaps === 1
    actions.push({
      key: 'images',
      text: `${imageGaps} ${one ? 'item needs' : 'items need'} an image before ${one ? 'it' : 'they'} can go live.`,
      href: '/media/queue',
      rank: 3,
    })
  }

  if (unseen > 0) {
    const one = unseen === 1
    actions.push({
      key: 'unseen',
      text: `${unseen} live ${one ? 'item was' : 'items were'} not viewed at all — improve the card or retire ${one ? 'it' : 'them'}.`,
      href: '/performance',
      rank: 4,
    })
  }

  actions.sort((a, b) => a.rank - b.rank)

  const lines = [
    `Pilot read-out — last ${days} days`,
    '',
    ...questions.map(
      (q) =>
        `• ${q.question} ${q.value} ${q.valueLabel}` +
        (q.verdict ? ` — ${VERDICT_LABEL[q.verdict]}` : '') +
        `. ${q.detail}.`,
    ),
    ...(actions.length > 0
      ? ['', 'Next:', ...actions.slice(0, 5).map((a, i) => `${i + 1}. ${a.text}`)]
      : []),
    '',
    'Figures are from the sample data set until real usage is connected. Targets are working assumptions.',
  ]

  return { questions, actions, summary: lines.join('\n') }
}
