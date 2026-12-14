import foods from '@/data/ingredientStarter.json'

type Food = { id: string; name: string; values: number[] }

export type FoodMatch = { id: string; name: string; /** Calories per 100 g, from the starter list. */ kcal: number }

/** Everyday words people type that the catalogue names differently. */
const ALIASES: Record<string, string[]> = {
  chicken: ['chicken-breast'],
  beef: ['ground-beef'],
  mince: ['ground-beef'],
  yoghurt: ['greek-yogurt'],
  yogurt: ['greek-yogurt'],
  tomatoes: ['tomato'],
  eggs: ['egg'],
  oats: ['rolled-oats'],
  porridge: ['rolled-oats'],
  rice: ['white-rice', 'brown-rice'],
  chickpea: ['chickpeas'],
  garbanzo: ['chickpeas'],
  courgette: [],
  aubergine: [],
  capsicum: ['bell-pepper'],
  pepper: ['bell-pepper'],
  oil: ['olive-oil'],
  'evoo': ['olive-oil'],
  potatoes: ['potato'],
  'sweet potatoes': ['sweet-potato'],
}

const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').replace(/\s+/g, ' ').trim()
const stem = (word: string) => word.replace(/(ies)$/, 'y').replace(/(es|s)$/, '')

/**
 * Foods matching what the creator typed: names, ids and everyday aliases.
 * Similar results sit together ("Chicken breast, cooked" and any other
 * preparation) with their preparation shown, so the right one can be picked.
 */
export function searchFoods(query: string, limit = 6): FoodMatch[] {
  const q = norm(query)
  if (q.length < 2) return []
  const words = q.split(' ').map(stem)
  const all = foods as (Food & Record<string, unknown>)[]
  const scored: { food: Food; score: number }[] = []
  for (const food of all) {
    const name = norm(food.name)
    const id = food.id.replace(/-/g, ' ')
    let score = 0
    if (name === q || id === q) score = 100
    else if (name.startsWith(q)) score = 80
    else if (words.every(word => name.split(' ').some(part => stem(part).startsWith(word)))) score = 60
    else if (words.every(word => id.split(' ').some(part => stem(part).startsWith(word)))) score = 50
    if ((ALIASES[q] ?? ALIASES[words.join(' ')] ?? []).includes(food.id)) score = Math.max(score, 70)
    if (score > 0) scored.push({ food, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name)).slice(0, limit).map(entry => ({ id: entry.food.id, name: entry.food.name, kcal: Math.round(entry.food.values[0]) }))
}

export type Flexible = 'to taste' | 'as needed'

export type IngredientRow = { amount: string; unit: string; name: string; prep: string; flexible: Flexible | null }

export const UNITS = ['g', 'oz', 'cup', 'tbsp', 'tsp', 'piece'] as const

/** One line of the ingredient list, as the recipe stores it. */
export function formatIngredient(row: IngredientRow): string {
  const name = row.name.trim()
  const prep = row.prep.trim() ? `, ${row.prep.trim()}` : ''
  if (row.flexible) return `${name}${prep}, ${row.flexible}`
  const amount = row.amount.trim()
  return [amount, amount ? row.unit : '', name].filter(Boolean).join(' ') + prep
}

/** Does this list already hold the same food, whatever its amount? */
export function existingRow(lines: readonly string[], name: string): number {
  const target = norm(name).replace(/,.*$/, '').trim()
  return lines.findIndex(line => norm(line.replace(/,\s*(to taste|as needed)\s*$/i, '')).includes(target))
}

/** Pasted "olive oil, 2 tbsp" and "2 tbsp olive oil" both parse; anything else is kept as typed. */
export function isFlexibleLine(line: string): Flexible | null {
  const found = /,\s*(to taste|as needed)\s*$/i.exec(line.trim())
  return found ? (found[1].toLowerCase() as Flexible) : null
}
