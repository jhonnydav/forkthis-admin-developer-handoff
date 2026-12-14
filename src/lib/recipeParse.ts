import { UNITS } from '@/lib/ingredientSearch'

/** A pasted recipe mapped to the creator's fields. Lines we cannot place are returned, never guessed. */
export type ParsedRecipe = { title: string; time: string; servings: string; ingredients: string[]; steps: string[]; unclear: string[] }

const INGREDIENTS = /^(ingredients?|you(’|')?ll need|what you need)\s*:?$/i
const METHOD = /^(method|instructions?|directions?|steps?|preparation)\s*:?$/i
const SERVINGS = /^(?:serves|servings|makes|yield)\s*:?\s*(\d{1,3})\b.*$/i
const TIME = /^(?:total time|cook time|time|ready in)\s*:?\s*(.+)$/i
const BULLET = /^\s*(?:[-*•▪◦]|\d{1,2}[.)](?=\s)|step\s+\d+\s*[:.)-]?)\s*/i
const AMOUNT = new RegExp(`^(?:\\d+(?:[./]\\d+)?|[½¼¾⅓⅔]|a pinch|a handful)\\s*(?:(?:${UNITS.join('|')}|tablespoons?|teaspoons?|cups?|grams?|ounces?|pounds?|lbs?|cloves?|slices?|cans?)\\b)?`, 'i')

export function parseRecipe(text: string): ParsedRecipe {
  const result: ParsedRecipe = { title: '', time: '', servings: '', ingredients: [], steps: [], unclear: [] }
  let section: 'none' | 'ingredients' | 'method' = 'none'
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (INGREDIENTS.test(line)) { section = 'ingredients'; continue }
    if (METHOD.test(line)) { section = 'method'; continue }
    const servings = SERVINGS.exec(line)
    if (servings) { result.servings = servings[1]; continue }
    const time = TIME.exec(line)
    if (time && line.length < 40) { result.time = time[1].trim(); continue }
    const body = line.replace(BULLET, '').trim()
    if (!body) continue
    if (section === 'ingredients') result.ingredients.push(body)
    else if (section === 'method') result.steps.push(body)
    else if (AMOUNT.test(body) && body.length < 80) result.ingredients.push(body)
    else if (!result.title && !result.ingredients.length && !result.steps.length && body.length <= 80 && !/[.!?]$/.test(body)) result.title = body
    else if (/^\s*\d{1,2}[.)]\s/.test(raw) || /[.!]$/.test(body) && body.length > 30) result.steps.push(body)
    else result.unclear.push(body)
  }
  return result
}
