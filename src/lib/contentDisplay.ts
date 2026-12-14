import type { ContentItem, ContentKind } from '@/models/content'
import { restaurantForHack, restaurants as allRestaurants } from '@/lib/hydrate'

/** Pure display helpers for the content table — kept out of the screen so
 * the "what does this row show" logic is testable without rendering. */

export function titleFor(item: ContentItem): string {
  if (item.kind === 'restaurant') return item.payload.name
  return item.payload.title
}

export function thumbnailFor(item: ContentItem): string | undefined {
  // Restaurants gained an optional image with in-console generation. It is
  // admin-only — nothing in `app-web` renders a restaurant record — but the
  // console's own tables are exactly where it earns its place.
  return item.payload.image
}

export function categoryFor(item: ContentItem): string | undefined {
  if (item.kind === 'recipe' || item.kind === 'hack') return item.payload.category
  return undefined
}

export function caloriesFor(item: ContentItem): number | undefined {
  if (item.kind === 'recipe' || item.kind === 'hack') return item.payload.calories
  return undefined
}

export function restaurantNameFor(item: ContentItem): string | undefined {
  if (item.kind !== 'hack') return undefined
  return restaurantForHack(item.payload)?.name ?? item.payload.restaurant
}

/** §7 — "hack count leads the restaurant table because that is the
 * coverage signal." Also the seed for Content Performance's coverage-gaps
 * metric in P3 — kept here as one pure function so both read the same
 * number. */
export function hackCountFor(restaurantId: string, items: ContentItem[]): number {
  const restaurant = allRestaurants.find((r) => r.id === restaurantId)
  if (!restaurant) return 0
  return items.filter(
    (it) => it.kind === 'hack' && restaurantForHack(it.payload)?.id === restaurantId,
  ).length
}


export const KIND_LABEL: Record<ContentKind, string> = {
  recipe: 'Recipes',
  hack: 'Fast hacks',
  restaurant: 'Restaurants',
}

export const KIND_ROUTE: Record<ContentKind, string> = {
  recipe: 'recipes',
  hack: 'hacks',
  restaurant: 'restaurants',
}

export const ROUTE_KIND: Record<string, ContentKind> = {
  recipes: 'recipe',
  hacks: 'hack',
  restaurants: 'restaurant',
}
