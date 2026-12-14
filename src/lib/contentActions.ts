import type { ContentItem } from '@/models/content'

type Dish = Exclude<ContentItem, { kind: 'restaurant' }>
const isDish = (item: ContentItem): item is Dish => item.kind !== 'restaurant'

export function contentSummary(items: ContentItem[]) {
  const dishes = items.filter(isDish)
  const count = (kind: Dish['kind'], status?: ContentItem['status']) =>
    dishes.filter(item => item.kind === kind && (!status || item.status === status)).length
  return {
    recipes: { total: count('recipe'), live: count('recipe', 'published') },
    hacks: { total: count('hack'), live: count('hack', 'published') },
    inReview: dishes.filter(item => item.status === 'in_review').length,
    drafts: dishes.filter(item => item.status === 'draft').length,
  }
}
