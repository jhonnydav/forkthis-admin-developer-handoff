import { describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import { publishedCatalogTemplates } from './catalogTemplates'

describe('Published catalog templates', () => {
  it('converts only published recipes and hacks, without making up ingredient weights', () => {
    const content = initialContentItems()
    const templates = publishedCatalogTemplates(content)
    expect(templates.map(card => card.id)).toEqual(content.filter(item => item.status === 'published' && item.kind !== 'restaurant').map(item => item.id))
    for (const template of templates) {
      expect(template.ingredients).toEqual([])
      expect(template.totals.calories).toBeGreaterThan(0)
    }
    const recipe = templates.find(card => card.card_type === 'recipe')
    expect(recipe?.ingredientHints?.length).toBeGreaterThan(0)
    expect(recipe?.steps.length).toBeGreaterThan(0)
    const hack = templates.find(card => card.card_type === 'food_hack')
    expect(hack?.chain_or_prep).toBeTruthy()
    expect(hack?.fast_hack_order?.order_name).toBeTruthy()
    expect(hack?.fast_hack_order?.comparison?.name).toBeTruthy()
    expect(hack?.image_url).toMatch(/\.webp$/)
  })
})
