import { restaurantNameFor } from '@/lib/contentDisplay'
import { topContent } from '@/lib/metrics/content'
import type { FunnelStep } from '@/lib/metrics/engagement'
import { dayStart, rangeEndDay, type Range } from '@/lib/metrics/window'
import type { Population } from '@/models/population'
import type { ContentItem } from '@/models/content'

/** Accounts created through the end of the period, not just in the period. */
export function registeredThrough(pop: Population, range: Range): number {
  return new Set(pop.users.filter(user => dayStart(user.signupDate) <= rangeEndDay(range)).map(user => user.id)).size
}

/** Compare losses stage-to-stage, using visits at the prior stage as the base. */
export function largestVisitDrop(steps: FunnelStep[]) {
  return steps.flatMap((step, i) => {
    const before = steps[i - 1]
    const lost = before ? before.reached - step.reached : 0
    return before && before.reached >= 5 && lost > 0
      ? [{ from: before.label, to: step.label, lost, eligible: before.reached, pct: lost / before.reached * 100 }]
      : []
  }).sort((a, b) => b.pct - a.pct || b.lost - a.lost)[0] ?? null
}

/** No zero-activity card is ever presented as a leader. Restaurant usage
 * means dish opens of its hacks, as restaurant pages are not instrumented. */
export function contentLeaders(pop: Population, items: ContentItem[], range: Range) {
  const ranked = topContent(pop, items, range, 'views', items.length)
  const viewed = ranked.filter(s => s.views > 0)
  const restaurantOfHack = new Map(items.filter(i => i.kind === 'hack').map(i => [i.id, restaurantNameFor(i)] as const))
  const restaurants = new Map<string, number>()
  for (const item of viewed) {
    const name = restaurantOfHack.get(item.id)
    if (name) restaurants.set(name, (restaurants.get(name) ?? 0) + item.views)
  }
  return {
    recipe: viewed.find(r => r.kind === 'recipe') ?? null,
    hack: viewed.find(r => r.kind === 'hack') ?? null,
    restaurant: [...restaurants].map(([name, views]) => ({ name, views })).sort((a, b) => b.views - a.views || a.name.localeCompare(b.name))[0] ?? null,
    dishOpens: ranked.filter(r => r.kind !== 'restaurant').reduce((sum, r) => sum + r.views, 0),
  }
}
