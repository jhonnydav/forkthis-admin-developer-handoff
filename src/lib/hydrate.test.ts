import { describe, expect, it } from 'vitest'
import { initialContentItems, restaurants, restaurantIdFor, restaurantForHack } from '@/lib/hydrate'
import { fastHacks } from '@/data/seed'

describe('initialContentItems', () => {
  it('is deterministic across calls', () => {
    expect(initialContentItems()).toEqual(initialContentItems())
  })

  it('covers every status at least once (so no section renders permanently empty)', () => {
    const statuses = new Set(initialContentItems().map((i) => i.status))
    expect(statuses).toEqual(
      new Set(['draft', 'in_review', 'approved', 'published', 'unpublished']),
    )
  })

  it('every rejected-back-to-draft item carries a non-empty reason', () => {
    for (const item of initialContentItems()) {
      if (item.status === 'draft' && item.rejectionReason !== undefined) {
        expect(item.rejectionReason.trim().length).toBeGreaterThan(0)
      }
    }
  })
})

describe('restaurant derivation (D-6 migration)', () => {
  it('derives one restaurant per distinct hack venue name, no duplicates', () => {
    const distinctNames = new Set(fastHacks.map((h) => h.restaurant))
    expect(restaurants).toHaveLength(distinctNames.size)
  })

  it('every hack resolves to a derived restaurant', () => {
    for (const hack of fastHacks) {
      expect(restaurantForHack(hack)).toBeDefined()
    }
  })

  it('restaurantIdFor is a stable slug', () => {
    expect(restaurantIdFor("Domino's")).toBe('restaurant_domino-s')
    expect(restaurantIdFor('Chick-fil-A')).toBe('restaurant_chick-fil-a')
  })
})

describe('review queue ages', () => {
  const DAY_MS = 86_400_000
  const ageDays = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS)

  /**
   * The age pill grades Fresh / Aging (3d+) / Overdue (14d+). With the seed's
   * uniform two-day spacing and `in_review` at every sixth position in the
   * status cycle, in-review ages came out as 6, 18, 30, 42… — one Aging item
   * and every other one Overdue. A three-band signal showing one band grades
   * nothing, and "oldest first" means nothing when everything is late.
   */
  const inReview = initialContentItems().filter((i) => i.status === 'in_review')

  it('has enough items to be worth grading', () => {
    expect(inReview.length).toBeGreaterThanOrEqual(3)
  })

  it('spans all three age bands', () => {
    const ages = inReview.map((i) => ageDays(i.createdAt))
    expect(ages.some((d) => d <= 3)).toBe(true)
    expect(ages.some((d) => d > 3 && d <= 14)).toBe(true)
    expect(ages.some((d) => d > 14)).toBe(true)
  })

  it('never dates an item in the future', () => {
    // A negative age was the original bug here.
    expect(inReview.every((i) => ageDays(i.createdAt) >= 0)).toBe(true)
  })
})
