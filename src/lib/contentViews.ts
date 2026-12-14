import type { ContentItem, ContentStatus } from '@/models/content'
import { caloriesFor, categoryFor, titleFor, restaurantNameFor } from '@/lib/contentDisplay'

/**
 * Filtering, sorting and saved views for the content list.
 *
 * Pure and separate from the screen, because "which rows should I see" is
 * the logic most worth testing here and the least worth re-deriving inside a
 * render. Every value is URL-serialisable — a filtered view of the catalogue
 * is something people paste to each other.
 */

/**
 * Saved views are the questions a content person actually opens the list to
 * answer. They are deliberately *not* just status shortcuts: "Missing image"
 * and "From import" cut across statuses, and those are the two that surface
 * work nobody would otherwise go looking for.
 */
export type ViewId = 'all' | 'needs_attention' | 'ready' | 'live' | 'missing_image' | 'imported'

export const VIEWS: { id: ViewId; label: string; hint: string }[] = [
  { id: 'all', label: 'All', hint: 'Everything of this kind' },
  {
    id: 'needs_attention',
    label: 'Needs attention',
    hint: 'Drafts, and anything sent back with a rejection reason',
  },
  { id: 'ready', label: 'Ready to publish', hint: 'Approved but not yet live' },
  { id: 'live', label: 'Live', hint: 'Published and visible in the app' },
  {
    id: 'missing_image',
    label: 'Missing image',
    hint: 'No image path — cuts across statuses, including live items',
  },
  { id: 'imported', label: 'From import', hint: 'Created by bulk PDF import' },
]

export const isViewId = (v: string | null): v is ViewId =>
  v !== null && VIEWS.some((view) => view.id === v)

function imagePathOf(item: ContentItem): string {
  return item.kind === 'restaurant' ? '' : item.payload.image
}

export function matchesView(item: ContentItem, view: ViewId): boolean {
  switch (view) {
    case 'needs_attention':
      return item.status === 'draft' || Boolean(item.rejectionReason)
    case 'ready':
      return item.status === 'approved'
    case 'live':
      return item.status === 'published'
    case 'missing_image':
      // Restaurants carry no image, so they can never be "missing" one —
      // including them would put six permanent rows in a view meant to be
      // emptied.
      return item.kind !== 'restaurant' && imagePathOf(item).trim() === ''
    case 'imported':
      return Boolean(item.sourceJobId)
    case 'all':
    default:
      return true
  }
}

export type SortKey = 'title' | 'category' | 'calories' | 'status' | 'updated' | 'author'
export type SortDir = 'asc' | 'desc'

export const isSortKey = (v: string | null): v is SortKey =>
  v === 'title' ||
  v === 'category' ||
  v === 'calories' ||
  v === 'status' ||
  v === 'updated' ||
  v === 'author'

/** Lifecycle order, so sorting by status walks the pipeline rather than the
 * alphabet — "approved, draft, in_review, published" tells you nothing. */
const STATUS_ORDER: Record<ContentStatus, number> = {
  draft: 0,
  in_review: 1,
  approved: 2,
  published: 3,
  unpublished: 4,
}

function sortValue(item: ContentItem, key: SortKey): string | number {
  switch (key) {
    case 'title':
      return titleFor(item).toLowerCase()
    case 'category':
      return categoryFor(item) ?? ''
    case 'calories':
      return caloriesFor(item) ?? -1
    case 'status':
      return STATUS_ORDER[item.status]
    case 'author':
      return item.author.toLowerCase()
    case 'updated':
    default:
      return new Date(item.updatedAt).getTime()
  }
}

export function sortItems(items: ContentItem[], key: SortKey, dir: SortDir): ContentItem[] {
  const factor = dir === 'asc' ? 1 : -1
  // Copied before sorting: the array comes from the store, and sorting in
  // place would mutate shared state behind React's back.
  return [...items].sort((a, b) => {
    const av = sortValue(a, key)
    const bv = sortValue(b, key)
    if (av < bv) return -1 * factor
    if (av > bv) return 1 * factor
    // Stable tiebreak, so equal rows do not shuffle between renders.
    return titleFor(a).localeCompare(titleFor(b))
  })
}

export function matchesSearch(item: ContentItem, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (q === '') return true
  const haystack = [
    titleFor(item),
    item.author,
    categoryFor(item) ?? '',
    restaurantNameFor(item) ?? '',
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

export type ContentQuery = {
  search: string
  status: ContentStatus | 'all'
  category: string | 'all'
  author: string | 'all'
  view: ViewId
  sort: SortKey
  dir: SortDir
}

export const DEFAULT_QUERY: ContentQuery = {
  search: '',
  status: 'all',
  category: 'all',
  author: 'all',
  view: 'all',
  sort: 'updated',
  dir: 'desc',
}

/** Everything except the sort — used to tell "no results" apart from "nothing
 * here yet", which need different empty states and different offers. */
export const hasActiveFilters = (q: ContentQuery): boolean =>
  q.search.trim() !== '' ||
  q.status !== 'all' ||
  q.category !== 'all' ||
  q.author !== 'all' ||
  q.view !== 'all'

export function applyQuery(items: ContentItem[], q: ContentQuery): ContentItem[] {
  const filtered = items.filter(
    (item) =>
      matchesView(item, q.view) &&
      (q.status === 'all' || item.status === q.status) &&
      (q.category === 'all' || categoryFor(item) === q.category) &&
      (q.author === 'all' || item.author === q.author) &&
      matchesSearch(item, q.search),
  )
  return sortItems(filtered, q.sort, q.dir)
}

/** Counts for the view chips, so each says how much work is behind it before
 * you click. A view chip reading zero is itself information. */
export function viewCounts(items: ContentItem[]): Record<ViewId, number> {
  const counts = {} as Record<ViewId, number>
  for (const view of VIEWS) counts[view.id] = items.filter((i) => matchesView(i, view.id)).length
  return counts
}
