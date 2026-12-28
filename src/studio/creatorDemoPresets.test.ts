import { describe, expect, it } from 'vitest'
import { creatorDemoPreset } from './creatorDemoPresets'

const nutrients = ['calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const
const rounded = (value: number) => Math.round(value * 10) / 10

describe('local creator demo presets', () => {
  it.each(['recipe', 'food_hack'] as const)('fills the meaningful %s sections with measured editable ingredients', kind => {
    const preset = creatorDemoPreset(kind)
    expect(preset.card_type).toBe(kind)
    expect(preset.title.trim()).not.toBe('')
    expect(preset.subtitle).toMatch(/demo portions|illustrative portion estimates/)
    expect(preset.image_url).not.toBe('')
    expect(preset.review_category).toBe('lunch')
    expect(preset.ingredients.length).toBeGreaterThan(3)
    expect(preset.steps.length).toBeGreaterThan(1)
    expect(preset.why_it_works?.length).toBeGreaterThan(0)
    expect(preset.goal_benefits?.length).toBeGreaterThan(0)
    for (const ingredient of preset.ingredients) {
      expect(ingredient.grams).toBeGreaterThan(0)
      expect(ingredient.source).toBe('manual')
      expect(ingredient.base_per_100g).toBeDefined()
      for (const key of nutrients) {
        expect(ingredient[key]).toBe(rounded(ingredient.base_per_100g![key] * ingredient.grams / 100))
      }
    }
    for (const key of nutrients) expect(preset.totals[key]).toBe(rounded(preset.ingredients.reduce((sum, row) => sum + row[key], 0)))
  })
  it('does not reintroduce difficulty or create a restaurant order for the home recipe', () => {
    const preset = creatorDemoPreset('recipe')
    expect(preset.prep_minutes).toBe(25)
    expect(preset.difficulty).toBeUndefined()
    expect(preset.fast_hack_order).toBeUndefined()
    expect(preset.image_url).toBe('/photos/grains-square-0.webp')
  })
  it('fills the Fast Hack ordering and comparison steps without claiming real-restaurant values', () => {
    const preset = creatorDemoPreset('food_hack')
    const order = preset.fast_hack_order!
    expect(preset.chain_or_prep).toMatch(/\(demo\)$/)
    expect(order.order_name).not.toBe('')
    expect(order.additions.length).toBeGreaterThan(0)
    expect(order.removals.length).toBeGreaterThan(0)
    expect(order.order_tip).toMatch(/verification/)
    expect(order.comparison?.name).toMatch(/Fictional.*estimated/)
    expect(order.comparison?.calories).toBe(761.1)
    expect(order.comparison?.protein_g).toBe(52.3)
    expect(preset.image_url).toBe('/img/create/carnitas-bowl.webp')
  })
  it('returns fresh copies so edits to one local draft cannot alter future demos', () => {
    const first = creatorDemoPreset('food_hack')
    first.ingredients[0].grams = 10
    first.ingredients[0].base_per_100g!.calories = 0
    first.fast_hack_order!.additions.push('Edited')
    first.totals.calories = 0
    first.steps[0] = 'Edited'
    const next = creatorDemoPreset('food_hack')
    expect(next.ingredients[0].grams).toBe(120)
    expect(next.ingredients[0].base_per_100g!.calories).toBe(212)
    expect(next.fast_hack_order!.additions).not.toContain('Edited')
    expect(next.totals.calories).toBeGreaterThan(0)
    expect(next.steps[0]).not.toBe('Edited')
  })
})
