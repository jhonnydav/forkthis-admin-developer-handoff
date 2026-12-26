import { describe, expect, it } from 'vitest'
import { comparisonSummary, formatNutritionValue, macroCheck, sugarCheck } from '@/lib/nutritionCheck'

describe('macroCheck', () => {
  it('warns when macros are more than 15% away from the calories', () => {
    // 30*4 + 40*4 + 10*9 = 370
    const r = macroCheck(600, 30, 40, 10)
    expect(r.tone).toBe('warn')
    expect(r.estimate).toBe(370)
    expect(r.text).toBe('Protein, carbs and fat add up to about 370 kcal — check the calories.')
  })

  it('confirms when everything is filled and within 15%', () => {
    const r = macroCheck(400, 30, 40, 10)
    expect(r.tone).toBe('info')
    expect(r.text).toBe('Macros add up to about 370 kcal.')
  })

  it('treats exactly 15% as within tolerance', () => {
    // estimate 340 vs 400 is exactly 15%
    expect(macroCheck(400, 22.5, 40, 10).tone).toBe('info')
  })

  it('says nothing while fields are still empty', () => {
    expect(macroCheck(0, 0, 0, 0).tone).toBe('none')
    expect(macroCheck(220, 30, 0, 10).tone).toBe('none')
    expect(macroCheck(0, 30, 40, 10).text).toBe('')
  })

  it('still warns with one macro missing if the gap is large', () => {
    expect(macroCheck(900, 30, 0, 10).tone).toBe('warn')
  })

  it('rounds the estimate', () => {
    expect(macroCheck(100, 2.3, 2.3, 1.1).estimate).toBe(28)
  })
})

describe('comparisonSummary', () => {
  it('reports savings and extra protein', () => {
    expect(comparisonSummary(450, 40, 900, 25)).toEqual({ calories: 'Saves 450 kcal', protein: '+15 g protein' })
  })

  it('reports the other direction without negative numbers', () => {
    expect(comparisonSummary(700, 20, 600, 30)).toEqual({ calories: '100 kcal more', protein: '10 g less protein' })
  })

  it('is null until both calorie values are set', () => {
    expect(comparisonSummary(450, 40, 0, 25)).toBeNull()
    expect(comparisonSummary(0, 40, 900, 25)).toBeNull()
  })
})

describe('sugarCheck', () => {
  it('flags more sugar than carbs', () => {
    expect(sugarCheck(30, 20)).toBe('Sugar (30 g) is more than the carbs (20 g) — sugar is part of the carbs.')
  })

  it('is quiet when sugar fits inside the carbs', () => {
    expect(sugarCheck(8, 20)).toBeNull()
    expect(sugarCheck(20, 20)).toBeNull()
  })

  it('is quiet while either figure is unknown — unknown is not zero', () => {
    expect(sugarCheck(undefined, 20)).toBeNull()
    expect(sugarCheck(5, 0)).toBeNull()
  })
})

describe('formatNutritionValue', () => {
  it('uses a single calorie separator while retaining compact gram values and exact magnitudes', () => {
    expect(formatNutritionValue(470, 'kcal')).toBe('470 kcal')
    expect(formatNutritionValue(0, 'kcal')).toBe('0 kcal')
    expect(formatNutritionValue('<0.1', 'kcal')).toBe('<0.1 kcal')
    expect(formatNutritionValue(39, 'g')).toBe('39g')
    expect(formatNutritionValue(0, 'g')).toBe('0g')
  })
})
