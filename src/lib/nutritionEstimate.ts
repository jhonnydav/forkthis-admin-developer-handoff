import foods from '@/data/ingredientStarter.json'

/** Snapshot of the consumer app's review-only starter data, not a verified source. */
type Food = { id: string; name: string; values: number[]; gramsPer: Record<string, number> }
export type Estimate = { calories: number; protein: number; carbs: number; fat: number }
export type EstimateResult = { values: Estimate; matches: { line: string; food: string; grams: number }[]; unresolved: string[] }

const units: Record<string, string> = {
  g: 'g', gram: 'g', grams: 'g', oz: 'oz', ounce: 'oz', ounces: 'oz',
  cup: 'cup', cups: 'cup', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', piece: 'piece', pieces: 'piece',
}
const fractions: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\beggs\b/g, 'egg')

function amount(text: string): number {
  return text.trim().split(/\s+/).reduce((sum, part) => {
    const mixed = /^(\d+)([½¼¾⅓⅔])$/.exec(part)
    const fraction = /^(\d+)\/(\d+)$/.exec(part)
    if (mixed) return sum + Number(mixed[1]) + fractions[mixed[2]]
    if (fraction) return sum + Number(fraction[1]) / Number(fraction[2])
    return sum + (fractions[part] ?? Number(part))
  }, 0)
}

/** Does not guess amounts or ambiguous foods; incomplete totals are never applied. */
export function estimateNutrition(lines: string[], servings: number): EstimateResult {
  const result: EstimateResult = { values: { calories: 0, protein: 0, carbs: 0, fat: 0 }, matches: [], unresolved: [] }
  for (const raw of lines.map(line => line.trim()).filter(Boolean)) {
    const match = /^((?:\d+[½¼¾⅓⅔]|\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔])(?:\s+(?:\d+\/\d+|[½¼¾⅓⅔]))?)\s+(.+)$/i.exec(raw)
    if (!match) { result.unresolved.push(raw); continue }
    const quantity = amount(match[1])
    const parts = match[2].split(/\s+/)
    const unit = units[parts[0].toLowerCase()] ?? 'piece'
    const foodText = units[parts[0].toLowerCase()] ? parts.slice(1).join(' ') : match[2]
    const key = normalize(foodText)
    const food = (foods as Food[]).find(item => normalize(item.name) === key || normalize(item.id) === key)
    const perUnit = unit === 'g' ? 1 : unit === 'oz' ? 28.3495 : food?.gramsPer[unit]
    const grams = perUnit ? perUnit * quantity : 0
    if (!food || !Number.isFinite(grams) || grams <= 0 || grams > 100000 || !Number.isFinite(servings) || servings < 1 || servings > 100) { result.unresolved.push(raw); continue }
    result.matches.push({ line: raw, food: food.name, grams })
    const factor = grams / 100 / servings
    result.values.calories += food.values[0] * factor
    result.values.protein += food.values[1] * factor
    result.values.carbs += food.values[2] * factor
    result.values.fat += food.values[3] * factor
  }
  for (const key of Object.keys(result.values) as (keyof Estimate)[]) result.values[key] = Math.round(result.values[key] * 10) / 10
  return result
}
