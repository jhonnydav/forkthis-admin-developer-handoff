import type { ContentItem } from '@/models/content'
import type { Population } from '@/models/population'
import { withinWindow, type Range } from '@/lib/metrics/window'

const normalise = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Count searches mentioning a known restaurant, without guessing synonyms. */
export function restaurantSearches(pop: Population, items: ContentItem[], range: Range) {
  const names = new Map<string, string>()
  for (const item of items) {
    if (item.kind !== 'restaurant') continue
    const name = normalise(item.payload.name)
    if (name) names.set(name, item.payload.name)
  }
  const counts = new Map<string, number>()
  for (const event of pop.events) {
    if (event.kind !== 'search' || !event.query || !withinWindow(event.at, range)) continue
    const query = ` ${normalise(event.query)} `
    for (const [name, label] of names) {
      if (query.includes(` ${name} `)) counts.set(label, (counts.get(label) ?? 0) + 1)
    }
  }
  return [...counts].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}
