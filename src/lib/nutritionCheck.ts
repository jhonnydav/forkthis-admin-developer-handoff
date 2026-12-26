/** Pure helpers for the editor's nutrition hints — kept out of the component
 * so the thresholds are tested rather than eyeballed. */

/** Display calories with a space, while compact nutrient grams remain unchanged.
 * Accept an already formatted comparison magnitude such as "<0.1" as well. */
export function formatNutritionValue(value: number | string, unit: string): string {
  return `${value}${unit === 'kcal' ? ' ' : ''}${unit}`
}

export type MacroCheck = {
  /** `warn`: the macros disagree with the calories. `info`: they agree.
   * `none`: not enough is filled in to say. */
  tone: 'warn' | 'info' | 'none'
  estimate: number
  text: string
}

/** 4 kcal per gram of protein and carbohydrate, 9 per gram of fat. */
export function macroCheck(calories: number, protein: number, carbs: number, fat: number): MacroCheck {
  const estimate = Math.round(protein * 4 + carbs * 4 + fat * 9)
  if (calories > 0 && estimate > 0 && Math.abs(estimate - calories) / calories > 0.15) {
    return {
      tone: 'warn',
      estimate,
      text: `Protein, carbs and fat add up to about ${estimate} kcal — check the calories.`,
    }
  }
  if (calories > 0 && protein > 0 && carbs > 0 && fat > 0) {
    return { tone: 'info', estimate, text: `Macros add up to about ${estimate} kcal.` }
  }
  return { tone: 'none', estimate, text: '' }
}

/** Sugar is a subset of carbohydrate, so more sugar than carbs is a typo.
 * `null` when either figure is unknown, because there is nothing to compare. */
export function sugarCheck(sugar: number | undefined, carbs: number): string | null {
  if (sugar === undefined || carbs <= 0) return null
  return sugar > carbs ? `Sugar (${sugar} g) is more than the carbs (${carbs} g) — sugar is part of the carbs.` : null
}

/** A hack against the usual order it replaces. `null` until both calorie
 * values exist, because a saving against zero means nothing. */
export function comparisonSummary(
  hackCalories: number,
  hackProtein: number,
  usualCalories: number,
  usualProtein: number,
): { calories: string; protein: string } | null {
  if (hackCalories <= 0 || usualCalories <= 0) return null
  const calDiff = usualCalories - hackCalories
  const proteinDiff = hackProtein - usualProtein
  return {
    calories: calDiff >= 0 ? `Saves ${calDiff} kcal` : `${Math.abs(calDiff)} kcal more`,
    protein: proteinDiff >= 0 ? `+${proteinDiff} g protein` : `${Math.abs(proteinDiff)} g less protein`,
  }
}
