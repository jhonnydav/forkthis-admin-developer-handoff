import type { ContentItem } from '@/models/content'

/** Pure queue helpers shared by the Review Queue (A-07) and Review Detail
 * (A-08), so "how old is this" and "what comes next" have one answer. */

const DAY_MS = 86_400_000

/** When the item started waiting; older records only know when they were made. */
export const waitingSince = (item: ContentItem): string => item.submittedAt ?? item.createdAt

/** Whole days since `createdAt`, rounded down — "0" until a full day passes. */
export function ageDays(createdAt: string, now: number = Date.now()): number {
  return Math.floor((now - new Date(createdAt).getTime()) / DAY_MS)
}

/**
 * Everything waiting on review, in the order a reviewer works it: oldest
 * `createdAt` first, ties by id so the order is stable between renders.
 *
 * This is the queue's *default* order only. The queue screen's age, source,
 * image and catalogue filters (and its newest-first toggle) are page-local
 * ways of slicing a backlog and live in that page's URL; applying them here
 * would make "Next" depend on a view the reviewer may have left long ago.
 * The queue keeps its own sort for its own table.
 */
export function reviewOrder(items: ContentItem[]): ContentItem[] {
  return items
    .filter((i) => i.status === 'in_review')
    .sort((a, b) => {
      const diff = new Date(waitingSince(a)).getTime() - new Date(waitingSince(b)).getTime()
      if (diff !== 0) return diff
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    })
}

export type QueuePosition = { index: number; total: number; prev?: string; next?: string }

/** Where `id` sits in `reviewOrder`, or `null` when it is not waiting on review. */
export function queuePosition(items: ContentItem[], id: string): QueuePosition | null {
  const order = reviewOrder(items)
  const index = order.findIndex((i) => i.id === id)
  if (index === -1) return null
  return {
    index,
    total: order.length,
    prev: order[index - 1]?.id,
    next: order[index + 1]?.id,
  }
}

/**
 * The item to open after deciding `decidedId`, from the order as it stood
 * *before* the decision (the decided item is still in it, so its neighbour
 * is knowable).
 *
 * - Middle of the queue → the one after it.
 * - Last → wraps to the first remaining item, so older work is not stranded.
 * - Only item → `null`: the reviewer is caught up.
 * - Not in the queue at all (another tab already moved it) → the head of the
 *   queue. There is no "after" to honour, and the oldest waiting item is
 *   where a reviewer would start anyway.
 */
export function nextAfterDecision(itemsBefore: ContentItem[], decidedId: string): string | null {
  const order = reviewOrder(itemsBefore)
  const index = order.findIndex((i) => i.id === decidedId)
  const remaining = order.filter((i) => i.id !== decidedId)
  if (remaining.length === 0) return null
  if (index === -1) return remaining[0].id
  return order[index + 1]?.id ?? remaining[0].id
}
