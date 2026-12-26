/** Keep the same canonical codes and mass factors as the consumer clients.
 * Ounces mean weight. US culinary volumes and count units need verified grams
 * because this ingredient-search contract provides only per-100g nutrients. */
export const MEASURE_OPTIONS = [
  ['g', 'Grams'], ['oz', 'Ounces (weight)'], ['mg', 'Milligrams'],
  ['lb', 'Pounds'], ['kg', 'Kilograms'], ['cup', 'Cups (US)'],
  ['tbsp', 'Tablespoons (US)'], ['tsp', 'Teaspoons (US)'],
  ['ml', 'Milliliters'], ['pt', 'Pints (US)'], ['qt', 'Quarts (US)'],
  ['gal', 'Gallons (US)'], ['piece', 'Pieces'], ['scoop', 'Scoops'], ['serving', 'Servings'],
] as const
export type Measure = typeof MEASURE_OPTIONS[number][0]
const MASS_FACTORS: Partial<Record<Measure, number>> = {
  g: 1, oz: 28.349523125, mg: 0.001, lb: 453.59237, kg: 1000,
}
export const isMass = (unit: Measure) => Object.hasOwn(MASS_FACTORS, unit)
export const massGrams = (amount: string, unit: Measure): string => {
  const number=Number(amount)
  const factor=MASS_FACTORS[unit]
  const grams = factor === undefined ? NaN : number * factor
  return amount.trim() && number > 0 && Number.isFinite(grams) ? String(grams) : ''
}
export const amountFromGrams = (grams: string, unit: Measure): string => {
  const factor=MASS_FACTORS[unit]
  const value=Number(grams)
  return grams.trim() && factor && Number.isFinite(value) && value>0 ? String(Number((value/factor).toPrecision(12))) : ''
}
const ALIASES: Record<string, Measure> = {
  g:'g', gram:'g', grams:'g', oz:'oz', ounce:'oz', ounces:'oz',
  mg:'mg', milligram:'mg', milligrams:'mg', lb:'lb', lbs:'lb', pound:'lb', pounds:'lb',
  kg:'kg', kilogram:'kg', kilograms:'kg', cup:'cup', cups:'cup',
  tbsp:'tbsp', tablespoon:'tbsp', tablespoons:'tbsp', tsp:'tsp', teaspoon:'tsp', teaspoons:'tsp',
  ml:'ml', milliliter:'ml', milliliters:'ml', millilitre:'ml', millilitres:'ml',
  pt:'pt', pint:'pt', pints:'pt', qt:'qt', quart:'qt', quarts:'qt',
  gal:'gal', gallon:'gal', gallons:'gal', scoop:'scoop', scoops:'scoop',
  piece:'piece', pieces:'piece', serving:'serving', servings:'serving',
}
export function parseMeasure(label: string): {quantity: string; measure: Measure} | null {
  const m=/^(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*([a-z]+)(?:\s*\(US\))?$/i.exec(label.trim())
  const measure=m && ALIASES[m[2].toLowerCase()]
  return m && measure ? {quantity:m[1],measure} : null
}
export function measureLabel(quantity: string, measure: Measure): string {
  if(measure==='g')return quantity+'g'
  if(['cup','piece','scoop','serving'].includes(measure))return quantity+' '+measure+(Number(quantity)===1?'':'s')
  return quantity+' '+measure
}
