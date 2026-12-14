import { restaurants } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

/** Seeded restaurants plus any added in the console, so a new one can be picked at once. */
export function restaurantNames(items: ContentItem[]): string[] {
  const managed = items.flatMap((item) => (item.kind === 'restaurant' ? [item.payload.name.trim()] : []))
  return [...new Set([...restaurants.map((r) => r.name), ...managed])].filter(Boolean).sort((a, b) => a.localeCompare(b))
}
