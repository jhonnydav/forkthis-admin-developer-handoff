import type { ContentItem } from '@/models/content'
import { modificationError } from '@/lib/orderBuilder'
import type { ConsumerCard } from './types'

export type CatalogTemplate = ConsumerCard & { ingredientHints?: string[]; publishedCatalog?: true }

/** The review catalogue and the Studio workspace are distinct sources. Reuse only published
 * catalogue content, carrying known totals without treating unweighed ingredient text as macros. */
export function publishedCatalogTemplates(items: readonly ContentItem[]): CatalogTemplate[] {
  return items.flatMap<CatalogTemplate>(item => {
    if (item.status !== 'published' || item.kind === 'restaurant') return []
    const dish = item.payload
    const imageRef = dish.image
    const image = imageRef.startsWith('/img/') || /^https:\/\//i.test(imageRef)
      ? /\.(?:webp|jpe?g|png|avif)(?:[?#]|$)/i.test(imageRef) || /^https:\/\//i.test(imageRef) ? imageRef : imageRef + '-1024.webp'
      : ''
    const shared = {
      id: item.id, title: dish.title, subtitle: dish.description, image_url: image, ingredients: [],
      totals: { calories: dish.calories, protein_g: dish.protein, carbs_g: dish.carbs, fat_g: dish.fat, fiber_g: 0 },
      publishedCatalog: true as const,
    }
    if (item.kind === 'recipe') {
      const payload = item.payload
      return [{
        ...shared, card_type: 'recipe' as const, chain_or_prep: '',
        dietary_tags: [...payload.filterTags], steps: [...payload.steps], ingredientHints: [...payload.ingredients],
      }]
    }
    const payload = item.payload
    const mods = (payload.orderMods ?? []).filter(mod => !modificationError(mod))
    return [{
      ...shared, card_type: 'food_hack' as const, chain_or_prep: payload.restaurant,
      dietary_tags: [], steps: [...payload.orderScript],
      fast_hack_order: {
        order_name: payload.orderBase?.trim() || payload.title,
        additions: mods.flatMap(mod => mod.kind === 'swap' ? [mod.replacement] : mod.kind === 'add' ? [mod.item] : []),
        removals: mods.filter(mod => mod.kind === 'swap' || mod.kind === 'remove').map(mod => mod.item),
        order_tip: [payload.proTip, ...mods.filter(mod => mod.kind === 'side').map(mod => `Ask for ${mod.item} on the side.`)].filter(Boolean).join(' '),
        ...(payload.comparisonName ? { comparison: { name: payload.comparisonName, calories: payload.comparisonCalories, protein_g: payload.comparisonProtein } } : {}),
      },
      why_it_works: [...payload.whyItWorks], goal_benefits: [...payload.goalBenefits],
      ingredientHints: [...(payload.nutritionEstimate?.ingredients ?? [])],
    }]
  })
}

export function mergeTemplateCatalog(workspace: readonly ConsumerCard[], published: readonly CatalogTemplate[]): CatalogTemplate[] {
  return [...workspace, ...published]
}
