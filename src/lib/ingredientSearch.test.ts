import { describe, expect, it } from 'vitest'
import { existingRow, formatIngredient, isFlexibleLine, searchFoods } from '@/lib/ingredientSearch'
import { looksLikeOneBlock, splitSteps } from '@/lib/stepSplit'

describe('searchFoods', () => {
  it('finds by name, partial name and everyday alias', () => {
    expect(searchFoods('olive oil')[0].name).toBe('Olive oil')
    expect(searchFoods('tomatoes')[0].name).toBe('Tomato')
    expect(searchFoods('chicken').map(food => food.name)).toContain('Chicken breast, cooked')
    expect(searchFoods('yoghurt')[0].name).toContain('Greek yogurt')
    expect(searchFoods('zzzz')).toEqual([])
  })
})

describe('formatIngredient', () => {
  it('writes an amount, or "to taste" without inventing a quantity', () => {
    expect(formatIngredient({ amount: '2', unit: 'tbsp', name: 'Olive oil', prep: '', flexible: null })).toBe('2 tbsp Olive oil')
    expect(formatIngredient({ amount: '', unit: 'g', name: 'Salt', prep: '', flexible: 'to taste' })).toBe('Salt, to taste')
    expect(isFlexibleLine('Salt, to taste')).toBe('to taste')
    expect(isFlexibleLine('2 tbsp olive oil')).toBeNull()
  })
  it('spots a food already in the list', () => {
    expect(existingRow(['2 tbsp Olive oil', '1 cup rice'], 'Olive oil')).toBe(0)
    expect(existingRow(['1 cup rice'], 'Olive oil')).toBe(-1)
  })
})

describe('splitSteps', () => {
  it('splits numbered, line-broken and sentence blocks without rewording', () => {
    expect(splitSteps('1. Chop the onions. 2. Simmer for 20 minutes. 3. Blend until smooth.')).toEqual(['Chop the onions.', 'Simmer for 20 minutes.', 'Blend until smooth.'])
    expect(splitSteps('- Chop\n- Simmer')).toEqual(['Chop', 'Simmer'])
    expect(splitSteps('Simmer for 20 minutes, then blend until smooth.')).toEqual(['Simmer for 20 minutes, then blend until smooth.'])
  })
  it('offers a split only for one long block', () => {
    const block = 'Chop the onions and garlic finely. Simmer the tomatoes with the stock for twenty minutes until soft. Blend until smooth and season.'
    expect(looksLikeOneBlock([block])).toBe(true)
    expect(looksLikeOneBlock(['Chop the onions.', 'Simmer.'])).toBe(false)
  })
})
