import { describe, expect, it } from 'vitest'
import { BRAND_NAMES, slotsForItem, vesselFor } from '@/lib/generationSlots'
import { initialContentItems } from '@/lib/hydrate'
import { composePrompt, containsBrand } from '@/lib/prompt'

const items = initialContentItems()
const firstOf = (kind: 'recipe' | 'hack' | 'restaurant') => items.find((i) => i.kind === kind)!

describe('vesselFor', () => {
  it('sends soups, salads and bowls overhead', () => {
    expect(vesselFor('Red Lentil Soup')).toBe('bowl')
    expect(vesselFor('Chickpea Cucumber Salad')).toBe('bowl')
    expect(vesselFor('Greek Yogurt with Berries')).toBe('bowl')
  })

  it('plates everything else', () => {
    expect(vesselFor('Baked Chicken & Sweet Potato')).toBe('plate')
  })
})

describe('slotsForItem', () => {
  it('fills a recipe from its own record and invents no portion', () => {
    const recipe = firstOf('recipe')
    const slots = slotsForItem(recipe)
    if (slots.template === 'restaurant') throw new Error('wrong template')
    if (recipe.kind !== 'recipe') throw new Error('wrong kind')
    expect(slots.dish).toBe(recipe.payload.title)
    // AI-IMAGERY: components come from the record, never inferred.
    for (const ingredient of recipe.payload.ingredients.slice(0, 3)) {
      expect(slots.components).toContain(ingredient)
    }
  })

  it('gives a hack its cuisine as context even when the title names no brand', () => {
    // The brand lives in the hack's own `restaurant` field, so a title like
    // "Grilled Nugget Salad" has nothing to substitute — and without this
    // the prompt would carry a bare dish name with the category dropped.
    const hack = firstOf('hack')
    const slots = slotsForItem(hack)
    if (slots.template === 'restaurant') throw new Error('wrong template')
    expect(slots.dish).toMatch(/fast-casual/i)
  })

  it('never lets a restaurant name reach the composed prompt', () => {
    for (const item of items) {
      const slots = slotsForItem(item)
      const prompt =
        slots.template === 'restaurant'
          ? composePrompt({ template: 'restaurant', slots: { cuisine: slots.cuisine } })
          : composePrompt({
              template: slots.template,
              slots: { dish: slots.dish, components: slots.components, vessel: slots.vessel },
            })
      expect(containsBrand(prompt, BRAND_NAMES)).toBeNull()
    }
  })

  it('uses the restaurant template and its own cuisine for a restaurant', () => {
    const slots = slotsForItem(firstOf('restaurant'))
    expect(slots.template).toBe('restaurant')
    if (slots.template !== 'restaurant') return
    expect(slots.cuisine.length).toBeGreaterThan(0)
  })
})
