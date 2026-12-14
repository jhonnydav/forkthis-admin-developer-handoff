import type { Population } from '@/models/population'
import type { ContentItem } from '@/models/content'
import { activeUsersOnDay, mau, newSignups, stickiness, wau } from '@/lib/metrics/users'
import { onboardingCompletionPct, sessionsPerUser } from '@/lib/metrics/engagement'
import { pipelineCounts, staleInReview } from '@/lib/metrics/content'
import { zeroResultSearches } from '@/lib/metrics/ai'
import { rangeLength, type Range } from '@/lib/metrics/window'

/**
 * §7.1 — Overview (A-02).
 *
 * Every figure here is composed from the *same* functions the detail
 * sections call. That is deliberate and structural: Overview does not
 * compute anything of its own, so it cannot drift from the section behind
 * it. `overview.consistency.test.ts` asserts the property holds anyway,
 * because "we import the same function" stops being true the first time
 * someone inlines a quick calculation here.
 */

export type OverviewTile = {
  key: string
  label: string
  value: number
  /** How to format `value` for display. */
  format: 'count' | 'percent' | 'ratio'
  /** Destination this tile links into. */
  href: string
  /** The section that owns the number, named on the tile. */
  owner: string
}

export function overviewTiles(
  p: Population,
  items: ContentItem[],
  range: Range,
): OverviewTile[] {
  const pipeline = pipelineCounts(items)
  return [
    {
      key: 'wau',
      label: 'Active users',
      value: wau(p),
      format: 'count',
      href: '/users',
      owner: 'People',
    },
    {
      key: 'signups',
      label: 'New signups',
      value: newSignups(p, range),
      format: 'count',
      href: '/users',
      owner: 'People',
    },
    {
      key: 'stickiness',
      label: 'Stickiness',
      value: stickiness(p),
      format: 'percent',
      href: '/users',
      owner: 'People',
    },
    {
      key: 'sessionsPerUser',
      label: 'Sessions per user',
      value: sessionsPerUser(p, range),
      format: 'ratio',
      href: '/users',
      owner: 'Engagement',
    },
    {
      key: 'onboarding',
      label: 'Onboarding completion',
      value: onboardingCompletionPct(p),
      format: 'percent',
      href: '/users',
      owner: 'Engagement',
    },
    {
      key: 'live',
      label: 'Live content',
      value: pipeline.published,
      format: 'count',
      // Carries the filter: landing on an unfiltered list of everything and
      // asking the reader to re-find the 8 defeats the point of the tile.
      href: '/content/recipes?status=published',
      owner: 'Catalogue',
    },
  ]
}

export type AttentionRow = { label: string; count: number; href: string; urgent: boolean }

/**
 * The attention band — anything needing a human. This is the part of
 * Overview that earns being looked at daily; the tiles above it are context.
 */
export function attentionRows(
  p: Population,
  items: ContentItem[],
  range: Range,
): AttentionRow[] {
  const pipeline = pipelineCounts(items)
  const stale = staleInReview(items).length
  const zeroResults = zeroResultSearches(p, range)
  const zeroTotal = zeroResults.reduce((sum, s) => sum + s.value, 0)

  return [
    {
      label: 'Awaiting review',
      count: pipeline.in_review,
      href: '/review',
      urgent: pipeline.in_review > 0,
    },
    {
      label: 'In review more than 3 days',
      count: stale,
      href: '/review',
      urgent: stale > 0,
    },
    {
      label: 'Approved, not yet published',
      count: pipeline.approved,
      href: '/content/recipes?status=approved',
      urgent: false,
    },
    {
      label: `Zero-result searches, last ${rangeLength(range)} days`,
      count: zeroTotal,
      href: '/performance',
      urgent: zeroTotal > 0,
    },
  ]
}

/** Daily active users, for the Overview sparkline. Named separately so the
 * tile list stays a plain data structure. */
export const overviewDau = (p: Population): number => activeUsersOnDay(p, 0)
export const overviewMau = (p: Population): number => mau(p)
