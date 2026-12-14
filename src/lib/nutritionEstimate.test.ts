import { describe, expect, it } from 'vitest'
import { estimateNutrition } from './nutritionEstimate'

describe('nutrition estimates', () => {
  it('calculates per serving from named foods and quantities', () => {
    const result = estimateNutrition(['200 g chicken breast', '1 cup brown rice'], 2)
    expect(result.unresolved).toEqual([])
    expect(result.matches.map(match => match.food)).toEqual(['Chicken breast, cooked', 'Brown rice, cooked'])
    expect(result.values.calories).toBe(284.9)
    expect(result.values.protein).toBe(33.6)
  })
  it('does not guess unknown foods, amounts or unsupported units', () => {
    const result = estimateNutrition(['chicken breast', '2 cups bread', '50 g mystery sauce', '1/0 g egg'], 1)
    expect(result.matches).toEqual([])
    expect(result.unresolved).toHaveLength(4)
  })
})
