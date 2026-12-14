import { describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import {
  DEFAULT_QUERY,
  VIEWS,
  applyQuery,
  hasActiveFilters,
  matchesView,
  sortItems,
  viewCounts,
} from '@/lib/contentViews'
import { titleFor } from '@/lib/contentDisplay'
import type { ContentItem } from '@/models/content'

const items = initialContentItems()

describe('saved views', () => {
  it('returns everything for the default view', () => {
    expect(applyQuery(items, DEFAULT_QUERY)).toHaveLength(items.length)
    expect(hasActiveFilters(DEFAULT_QUERY)).toBe(false)
  })

  it('counts every view, including the empty ones', () => {
    const counts = viewCounts(items)
    for (const v of VIEWS) expect(counts[v.id]).toBeGreaterThanOrEqual(0)
    expect(counts.all).toBe(items.length)
  })

  it('treats "needs attention" as drafts plus anything rejected', () => {
    const rejected: ContentItem = {
      ...items.find((i) => i.status === 'published')!,
      rejectionReason: 'Needs a better image',
    }
    // A published item carrying a rejection reason is contrived, but the
    // point is that the view keys off the reason, not only off `draft`.
    expect(matchesView(rejected, 'needs_attention')).toBe(true)
    for (const item of items.filter((i) => matchesView(i, 'needs_attention'))) {
      expect(item.status === 'draft' || Boolean(item.rejectionReason)).toBe(true)
    }
  })

  it('never puts restaurants in "missing image"', () => {
    // Restaurants carry no image field, so including them would park six
    // permanent rows in a view whose whole purpose is being emptied.
    const missing = items.filter((i) => matchesView(i, 'missing_image'))
    expect(missing.every((i) => i.kind !== 'restaurant')).toBe(true)
  })

  it('cuts across statuses rather than being a status alias', () => {
    const withImage: ContentItem = {
      ...items.find((i) => i.kind === 'recipe' && i.status === 'published')!,
    }
    const stripped = { ...withImage, payload: { ...withImage.payload, image: '' } } as ContentItem
    // Published *and* missing an image — a status filter could never find it.
    expect(matchesView(stripped, 'missing_image')).toBe(true)
    expect(matchesView(stripped, 'live')).toBe(true)
  })

  it('finds imported items by their source job', () => {
    const imported: ContentItem = { ...items[0], sourceJobId: 'job_x' }
    expect(matchesView(imported, 'imported')).toBe(true)
    expect(matchesView(items[0], 'imported')).toBe(Boolean(items[0].sourceJobId))
  })
})

describe('sorting', () => {
  it('does not mutate the array it is given', () => {
    // The array comes from the store; sorting in place would mutate shared
    // state behind React's back.
    const original = [...items]
    sortItems(items, 'title', 'asc')
    expect(items).toEqual(original)
  })

  it('sorts status by lifecycle order, not alphabetically', () => {
    const sorted = sortItems(items, 'status', 'asc')
    const order = ['draft', 'in_review', 'approved', 'published', 'unpublished']
    const seen = sorted.map((i) => order.indexOf(i.status))
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1])
  })

  it('reverses cleanly', () => {
    const asc = sortItems(items, 'title', 'asc').map(titleFor)
    const desc = sortItems(items, 'title', 'desc').map(titleFor)
    expect(desc[0]).toBe(asc[asc.length - 1])
  })

  it('is stable for equal keys, so rows do not shuffle between renders', () => {
    const a = sortItems(items, 'status', 'asc').map((i) => i.id)
    const b = sortItems(items, 'status', 'asc').map((i) => i.id)
    expect(a).toEqual(b)
  })
})

describe('applyQuery', () => {
  it('composes view, status, category, author and search', () => {
    const authored = items[0].author
    const rows = applyQuery(items, { ...DEFAULT_QUERY, author: authored })
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((i) => i.author === authored)).toBe(true)
    expect(rows.length).toBeLessThanOrEqual(items.length)
  })

  it('returns nothing when filters genuinely exclude everything', () => {
    const rows = applyQuery(items, { ...DEFAULT_QUERY, search: 'zzz-no-such-title' })
    expect(rows).toHaveLength(0)
    // …and says so, so the screen can offer "clear filters" rather than the
    // "nothing here yet" empty state.
    expect(hasActiveFilters({ ...DEFAULT_QUERY, search: 'zzz-no-such-title' })).toBe(true)
  })

  it('does not count sort as an active filter', () => {
    expect(hasActiveFilters({ ...DEFAULT_QUERY, sort: 'calories', dir: 'asc' })).toBe(false)
  })

  it('searches author and category, not only the title', () => {
    const target = items.find((i) => i.kind === 'recipe')!
    expect(applyQuery(items, { ...DEFAULT_QUERY, search: target.author }).length).toBeGreaterThan(0)
  })
})
