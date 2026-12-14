import type { ContentItem } from '@/models/content'
import { missingFieldEntries } from '@/lib/contentValidation'

export type ImpactCounts = { inReview: number; approved: number; draft: number }

export type Impact = {
  /** Blocked under the stored rules. */
  now: ImpactCounts
  /** Blocked under the draft rules. */
  next: ImpactCounts
  /** Change in blocked in-review + approved items. Drafts are left out: a
   * draft is allowed to be incomplete, so it is counted but never alarming. */
  delta: number
  /** In review or approved items blocked by the draft rules but not the stored ones. */
  newlyBlocked: number
  /** In review or approved items blocked now that the draft rules would let through. */
  unblocked: number
}

function count(items: ContentItem[], rules: string[]): ImpactCounts {
  const out: ImpactCounts = { inReview: 0, approved: 0, draft: 0 }
  for (const item of items) {
    // Restaurants are left out of every count: no policy field applies to
    // them, so rules can never change whether one is blocked — and counting
    // structurally incomplete ones would contradict "Restaurants aren't
    // affected".
    if (item.kind === 'restaurant') continue
    if (missingFieldEntries(item, rules).length === 0) continue
    if (item.status === 'in_review') out.inReview++
    else if (item.status === 'approved') out.approved++
    else if (item.status === 'draft') out.draft++
  }
  return out
}

/** What changing `requiredForPublish` from `stored` to `draft` does to the
 * items already on their way to publishing. Pure: items and rules passed in. */
export function blockedImpact(items: ContentItem[], stored: string[], draft: string[]): Impact {
  const now = count(items, stored)
  const next = count(items, draft)
  // Per item as well as totals: ticking one rule and unticking another can
  // swap which items are blocked while the totals stay level.
  let newlyBlocked = 0
  let unblocked = 0
  for (const item of items) {
    if (item.kind === 'restaurant' || (item.status !== 'in_review' && item.status !== 'approved')) continue
    const before = missingFieldEntries(item, stored).length > 0
    const after = missingFieldEntries(item, draft).length > 0
    if (after && !before) newlyBlocked++
    else if (before && !after) unblocked++
  }
  return { now, next, delta: next.inReview + next.approved - (now.inReview + now.approved), newlyBlocked, unblocked }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function impactMessage(impact: Impact): { text: string; tone: 'neutral' | 'attention' } {
  const { next, newlyBlocked, unblocked } = impact
  if (newlyBlocked === 0 && unblocked === 0) {
    return { tone: 'neutral', text: 'No items currently waiting in review or approved are affected.' }
  }
  if (newlyBlocked > 0 && unblocked > 0) {
    return {
      tone: 'attention',
      text:
        `With these rules, ${plural(newlyBlocked, 'item', 'items')} waiting in review or approved would become blocked ` +
        `and ${plural(unblocked, 'item', 'items')} would no longer be blocked.`,
    }
  }
  if (newlyBlocked === 0) {
    return { tone: 'neutral', text: `${plural(unblocked, 'fewer item', 'fewer items')} would be blocked.` }
  }
  return {
    tone: 'attention',
    text:
      `With these rules, ${plural(next.inReview, 'item', 'items')} waiting in review and ` +
      `${plural(next.approved, 'approved item', 'approved items')} would be missing required fields ` +
      `(${newlyBlocked} more than now).`,
  }
}
