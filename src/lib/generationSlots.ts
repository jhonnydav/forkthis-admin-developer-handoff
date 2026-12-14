import type { ContentItem } from '@/models/content'
import type { TemplateId } from '@/models/asset'
import { restaurantForHack, restaurants as allRestaurants } from '@/lib/hydrate'
import { substituteBrand, type Vessel } from '@/lib/prompt'
import { mealCategoryLabels } from '@/data/seed'

/** Every seeded restaurant name — the set the brand guard checks against. */
export const BRAND_NAMES: string[] = allRestaurants.map((r) => r.name)

export type PrefilledSlots =
  | {
      template: Extract<TemplateId, 'recipe' | 'hack'>
      dish: string
      components: string
      vessel: Vessel
      /** Brands removed from the subject, shown struck through in the panel. */
      substituted: string[]
    }
  | { template: 'restaurant'; cuisine: string; substituted: string[] }

/**
 * Bowls are shot overhead and plates at 45°, so the vessel decides the
 * camera line. Guessing from the dish is only a starting point — the field
 * is editable, because "salad" in a bowl and "salad" on a plate are both
 * ordinary and only a person knows which this is.
 */
const BOWL_WORDS = /\b(soup|salad|bowl|oat|yogurt|porridge|stew|curry|chili|smoothie)\b/i

export function vesselFor(title: string): Vessel {
  return BOWL_WORDS.test(title) ? 'bowl' : 'plate'
}

/**
 * Fill the three slots from the item.
 *
 * The subject is where a brand would otherwise reach the model — a hack's
 * title routinely names the chain — so the substitution happens here, at the
 * point the subject is built, rather than being left to whoever assembles
 * the prompt. See `substituteBrand` for why the request matters separately
 * from the image.
 */
export function slotsForItem(item: ContentItem): PrefilledSlots {
  if (item.kind === 'restaurant') {
    return { template: 'restaurant', cuisine: item.payload.cuisine, substituted: [] }
  }

  if (item.kind === 'recipe') {
    const p = item.payload
    return {
      template: 'recipe',
      dish: p.title,
      components: componentsFrom(p.ingredients, p.description),
      vessel: vesselFor(p.title),
      substituted: [],
    }
  }

  const p = item.payload
  const cuisine = restaurantForHack(p)?.cuisine ?? 'Unspecified'
  const { text, replaced } = substituteBrand(p.title, BRAND_NAMES, cuisine)

  /**
   * A hack belongs to a restaurant, and that is the context the image needs
   * — but the brand is held in its own field, so a title like "Grilled
   * Nugget Salad" carries no brand to substitute *and* no context either.
   * Substituting alone would have left the prompt as a bare dish name with
   * the category silently dropped.
   *
   * So: where a brand was found in the title it is replaced (the
   * substitution already carries the cuisine); where none was, the cuisine
   * is prepended. Either way the model is told the category and never the
   * company.
   */
  const dish = replaced.length > 0 ? text : `${cuisineDescriptor(cuisine)} ${text}`.trim()

  return {
    template: 'hack',
    dish,
    components: componentsFrom([], p.description),
    vessel: vesselFor(p.title),
    substituted: replaced,
  }
}

/**
 * `AI-IMAGERY.md`: components are "ingredient names and explicit serving
 * quantities from the approved recipe record. Do not infer a larger portion
 * for visual impact." So this copies what the record says and invents
 * nothing — where there are no ingredients (a hack), it falls back to the
 * description rather than making a portion up.
 */
function componentsFrom(ingredients: string[], description: string): string {
  const listed = ingredients.filter(Boolean).slice(0, 6)
  return listed.length > 0 ? listed.join(', ') : description
}

/** Mirrors `substituteBrand`'s own descriptor so a prepended cuisine and a
 * substituted one read identically. */
function cuisineDescriptor(cuisine: string): string {
  const c = cuisine.trim()
  if (!c || /unspecified/i.test(c)) return 'fast-casual'
  if (/fast food/i.test(c)) return 'fast-casual'
  return `${c} fast-casual`
}

/**
 * Metadata for the media library's filters — not the prompt.
 *
 * The restaurant name belongs here and nowhere near a provider: internally
 * it is how someone finds "the Chipotle images"; in a prompt it would be a
 * request to depict a named company's food. Two different uses of the same
 * string, and only one of them is safe.
 */
export function tagsForItem(item: ContentItem): string[] {
  const tags: string[] = [item.kind]
  if (item.kind === 'restaurant') {
    tags.push(item.payload.name, item.payload.cuisine)
  } else {
    tags.push(item.payload.category)
    if (item.kind === 'hack') tags.push(restaurantForHack(item.payload)?.name ?? item.payload.restaurant)
  }
  return [...new Set(tags.filter(Boolean))]
}

export const categoryLabel = (c: string): string =>
  mealCategoryLabels[c as keyof typeof mealCategoryLabels] ?? c
