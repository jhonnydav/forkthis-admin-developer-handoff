import { expect, it } from 'vitest'
import { RESTAURANTS, buildPrompt, buildRestaurantPrompt, parseNewRestaurant } from './buildPrompt'

const food = { dish: 'Test dish', ingredients: ['chicken'] }

it('builds every packaging entry with one of two angles, the grey backdrop and no brand name', () => {
  for (const restaurant of RESTAURANTS) {
    expect(new Set(restaurant.items.map(item => item.id)).size).toBe(restaurant.items.length)
    for (const item of restaurant.items) {
      const prompt = buildRestaurantPrompt(restaurant.id, item.id, food)
      expect(Number(prompt.includes('Straight-on horizontal')) + Number(prompt.includes("Top-down bird's-eye"))).toBe(1)
      expect(prompt).toContain('#CDCDCD')
      expect(prompt).not.toContain(restaurant.name)
    }
  }
})

it('refuses unknown food types and branded or malformed new restaurants', () => {
  expect(() => buildPrompt({ ...food, foodType: 'constructor' })).toThrow()
  const record = { id: 'joes', name: "Joe's", status: 'active', items: [{ id: 'burger', foodType: 'burger', name: 'Burger', packaging: 'plain white paper', evidence: 'needs-photo-check' }] }
  expect(parseNewRestaurant(JSON.stringify(record)).status).toBe('draft')
  record.items[0].packaging = "Joe's printed box"
  expect(() => parseNewRestaurant(JSON.stringify(record))).toThrow()
})
