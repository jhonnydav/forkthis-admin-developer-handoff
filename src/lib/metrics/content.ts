import type { Population } from '@/models/population'
import type { ContentItem } from '@/models/content'
import { titleFor, restaurantNameFor } from '@/lib/contentDisplay'
import {
  dayStart,
  delta,
  weekKey,
  withinWindow,
  type Range,
  type Slice,
} from '@/lib/metrics/window'

/** §7.4 — Content Performance (A-13). Joins the population's content-
 * referencing events against the catalogue, so a ranking only ever names
 * items that actually exist. */

export type ContentStat = {
  id: string
  title: string
  kind: ContentItem['kind']
  views: number
  saves: number
  /** The same two counts one window earlier, for the period comparison. */
  prevViews: number
  prevSaves: number
}

/**
 * `back` shifts to the same-length window one period earlier — the parameter
 * every other metric family here already had and this one did not.
 *
 * Without it the whole of Content Performance showed current-window counts
 * with no counterpart, so a rising item and a dying one looked identical and
 * "underperforming" could not tell never-worked from stopped-working. Each
 * stat now carries its own previous-period pair rather than the screen
 * computing a second map and joining by id, which is where the two would
 * drift apart.
 */
function statsById(p: Population, items: ContentItem[], range: Range): Map<string, ContentStat> {
  const byId = new Map<string, ContentStat>()
  for (const item of items) {
    byId.set(item.id, {
      id: item.id,
      title: titleFor(item),
      kind: item.kind,
      views: 0,
      saves: 0,
      prevViews: 0,
      prevSaves: 0,
    })
  }
  for (const e of p.events) {
    if (!e.contentId) continue
    const current = withinWindow(e.at, range, 0)
    const previous = !current && withinWindow(e.at, range, 1)
    if (!current && !previous) continue
    const stat = byId.get(e.contentId)
    // An event referencing content that is no longer in the catalogue is
    // skipped rather than counted under a placeholder — a ranking row with
    // no item behind it is worse than a shorter ranking.
    if (!stat) continue
    if (e.kind === 'view') {
      if (current) stat.views++
      else stat.prevViews++
    }
    if (e.kind === 'save') {
      if (current) stat.saves++
      else stat.prevSaves++
    }
  }
  return byId
}

/** Period-over-period change in views + saves, or null with no baseline. */
export const trendOf = (s: ContentStat): number | null =>
  delta(engagementOf(s), s.prevViews + s.prevSaves)

export function topContent(
  p: Population,
  items: ContentItem[],
  range: Range,
  by: 'views' | 'saves',
  limit = 8,
): ContentStat[] {
  return [...statsById(p, items, range).values()]
    .sort((a, b) => b[by] - a[by])
    .slice(0, limit)
}

/** Views + saves, the ranking key for the underperformer list. Exported so
 * the screen can label the same number it sorts by — labelling views while
 * sorting on the combined figure makes the list look mis-ordered. */
export const engagementOf = (s: ContentStat): number => s.views + s.saves

/**
 * Published recipes and hacks with the least engagement — given equal weight
 * with top content, because this is the list you act on.
 *
 * Restaurants are excluded. They are catalogue entries rather than things
 * anyone views or saves, so their engagement is structurally zero and they
 * would permanently occupy the top of this list, crowding out the items it
 * exists to surface. Restaurant coverage is its own view
 * (`hacksPerRestaurant`), which is the question actually worth asking there.
 */
export function bottomContent(
  p: Population,
  items: ContentItem[],
  range: Range,
  limit = 8,
): ContentStat[] {
  const eligible = items.filter((i) => i.status === 'published' && i.kind !== 'restaurant')
  const stats = [...statsById(p, eligible, range).values()]
  if (stats.length === 0) return []
  /**
   * Below the median **of its own kind**, then capped.
   *
   * Two corrections in one. The first: a fixed "lowest `limit`" returned
   * everything while the catalogue was smaller than the limit, so the panel
   * was a census sorted ascending and the most-viewed item in the product
   * showed up under "Underperforming".
   *
   * The second is why the median is per kind. Hacks out-view recipes by
   * roughly 5x, so a single pooled median is set by the hacks and virtually
   * every recipe falls under it — the second-most-used recipe in the
   * catalogue was being listed as underperforming. An item is only lagging
   * relative to the things it competes with, which is its own format.
   */
  /**
   * A kind is only judged when there are enough of it to have a middle.
   *
   * With two published hacks, one of them is below the median by
   * construction — the fixture had exactly that, and the third most-viewed
   * hack in the catalogue was being called underperforming on a sample of
   * two. Four is the smallest pool where "below the middle" describes the
   * item rather than the arithmetic.
   */
  const MIN_SAMPLE = 4
  const medians = new Map<ContentItem['kind'], number>()
  for (const kind of new Set(stats.map((s) => s.kind))) {
    const sorted = stats
      .filter((s) => s.kind === kind)
      .map(engagementOf)
      .sort((a, b) => a - b)
    if (sorted.length < MIN_SAMPLE) continue
    const mid = Math.floor(sorted.length / 2)
    medians.set(
      kind,
      sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid],
    )
  }
  return stats
    .filter((s) => medians.has(s.kind) && engagementOf(s) < medians.get(s.kind)!)
    .sort((a, b) => engagementOf(a) - engagementOf(b))
    .slice(0, limit)
}

/**
 * Kinds with too few published items to rank, so the panel can say so
 * instead of silently omitting them. Mirrors `bottomContent`'s MIN_SAMPLE.
 */
export function underJudgedKinds(items: ContentItem[]): ContentItem['kind'][] {
  const published = items.filter((i) => i.status === 'published' && i.kind !== 'restaurant')
  const counts = new Map<ContentItem['kind'], number>()
  for (const i of published) counts.set(i.kind, (counts.get(i.kind) ?? 0) + 1)
  return [...counts.entries()].filter(([, n]) => n < 4).map(([k]) => k)
}

/** How many published, non-restaurant items `bottomContent` chose from — so
 * the panel can say "5 of 7" rather than implying the catalogue is larger. */
export const underperformerPool = (items: ContentItem[]): number =>
  items.filter((i) => i.status === 'published' && i.kind !== 'restaurant').length

/**
 * Coverage gaps, thin end first.
 *
 * Sorting these ascending is the whole point: a coverage view sorted
 * descending shows you your best-covered restaurants, which is not what
 * anyone opens a coverage view to find.
 */
export function hacksPerRestaurant(items: ContentItem[]): Slice[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    if (item.kind !== 'hack') continue
    const name = restaurantNameFor(item) ?? 'Unassigned'
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  // Restaurants in the catalogue with no hacks at all are the biggest gap of
  // the lot, and counting only hacks would omit them entirely.
  for (const item of items) {
    if (item.kind !== 'restaurant') continue
    const name = titleFor(item)
    if (!counts.has(name)) counts.set(name, 0)
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => a.value - b.value)
}

export function itemsPerCategory(items: ContentItem[]): Slice[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    if (item.kind === 'restaurant') continue
    const category = item.payload.category
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label: label[0].toUpperCase() + label.slice(1), value }))
    .sort((a, b) => a.value - b.value)
}

export function dietTagCoverage(items: ContentItem[]): Slice[] {
  const counts = new Map<string, number>()
  for (const item of items) {
    if (item.kind === 'restaurant') continue
    for (const tag of item.payload.filterTags ?? []) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => a.value - b.value)
}

export type VelocityRow = { week: string; byAuthor: Record<string, number>; total: number }

/** Items published per week, by author. Uses the catalogue's own
 * `updatedAt` on published items rather than the fixture's `publish`
 * events — the catalogue is the authority on what is actually live. */
export function publishVelocity(items: ContentItem[], weeks = 8): VelocityRow[] {
  const byWeek = new Map<string, Map<string, number>>()
  for (const item of items) {
    if (item.status !== 'published') continue
    const week = weekKey(item.updatedAt)
    const inner = byWeek.get(week) ?? new Map<string, number>()
    inner.set(item.author, (inner.get(item.author) ?? 0) + 1)
    byWeek.set(week, inner)
  }
  return [...byWeek.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, weeks)
    .reverse()
    .map(([week, inner]) => ({
      week,
      byAuthor: Object.fromEntries(inner),
      total: [...inner.values()].reduce((a, b) => a + b, 0),
    }))
}

/** Content pipeline counts — shared by Overview and Content Performance so
 * the two cannot disagree. */
export function pipelineCounts(items: ContentItem[]): Record<ContentItem['status'], number> {
  const counts = {
    draft: 0,
    in_review: 0,
    approved: 0,
    published: 0,
    unpublished: 0,
  } as Record<ContentItem['status'], number>
  for (const item of items) counts[item.status]++
  return counts
}

/** Items sitting in review longer than `days` — the attention band on
 * Overview. Age is measured from the catalogue's own timestamps. */
export function staleInReview(items: ContentItem[], days = 3): ContentItem[] {
  const cutoff = Date.now() - days * 86_400_000
  return items
    .filter((i) => i.status === 'in_review' && dayStart(i.createdAt) < cutoff)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
}
