import { describe, expect, it } from 'vitest'
import { parseRecipe } from '@/lib/recipeParse'

describe('parseRecipe', () => {
  it('reads a recipe with headings, bullets and numbers', () => {
    expect(parseRecipe('Tomato soup\nServes 4\nTime: 30 min\nIngredients:\n- 2 tbsp olive oil\n• salt\nMethod\n1. Warm the oil.\n2) Simmer.')).toEqual({
      title: 'Tomato soup', servings: '4', time: '30 min', ingredients: ['2 tbsp olive oil', 'salt'], steps: ['Warm the oil.', 'Simmer.'], unclear: [],
    })
  })

  it('places obvious lines without headings and keeps the rest as unclear', () => {
    const parsed = parseRecipe('Toast\n2 slices bread\nToast the bread until it is golden on both sides.\nmum’s favourite')
    expect(parsed.ingredients).toEqual(['2 slices bread'])
    expect(parsed.steps).toEqual(['Toast the bread until it is golden on both sides.'])
    expect(parsed.unclear).toEqual(['mum’s favourite'])
  })
})
