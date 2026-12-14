import type { ContentItem, ContentKind } from '@/models/content'
import type { MealCategory } from '@/data/seed'

/** A new, unsaved id — distinct from both the seed's short inner ids
 * (`test`, `chicken-bowl`, ...) and the `content_<kind>_<id>` outer id
 * `hydrate.ts` derives from them, so a freshly created item can never
 * collide with a hydrated one. */
function newId(kind: ContentKind): { innerId: string; outerId: string } {
  const innerId = `new_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  return { innerId, outerId: `content_${kind}_${innerId}` }
}

/**
 * A blank `ContentItem` for `/content/:kind/new` — one factory per kind so
 * the editor never has to know each payload's required shape by hand.
 *
 * `defaultCategory` comes from Settings (A-15). Passed in rather than read
 * from the store so this stays pure; the fallback keeps every existing
 * caller and test working unchanged.
 */
export function blankItemFor(
  kind: ContentKind,
  author: string,
  defaultCategory: MealCategory = 'lunch',
): ContentItem {
  const { innerId, outerId } = newId(kind)
  const now = new Date().toISOString()
  const base = { id: outerId, status: 'draft' as const, author, createdAt: now, updatedAt: now }

  if (kind === 'recipe') {
    return {
      ...base,
      kind: 'recipe',
      payload: {
        id: innerId, title: '', description: '', image: '', time: '',
        calories: 0, protein: 0, carbs: 0, fat: 0, difficulty: 'Easy',
        ingredients: [], steps: [], filterTags: [], category: defaultCategory,
      },
    }
  }
  if (kind === 'hack') {
    return {
      ...base,
      kind: 'hack',
      payload: {
        id: innerId, restaurant: '', title: '', description: '', image: '',
        calories: 0, protein: 0, carbs: 0, fat: 0, tag: '', dietTag: '',
        distanceMi: 0, etaMinutes: 0, rating: 0, orderScript: [], proTip: '',
        goalBenefits: [], comparisonName: '', comparisonCalories: 0,
        comparisonProtein: 0, whyItWorks: [], filterTags: [], category: defaultCategory,
      },
    }
  }
  return {
    ...base,
    kind: 'restaurant',
    payload: { id: innerId, name: '', location: '', cuisine: '', hours: '', notes: '' },
  }
}
