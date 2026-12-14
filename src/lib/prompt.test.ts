import { describe, expect, it } from 'vitest'
import {
  HOUSE_STYLE_MARKERS,
  REFERENCE_LINE,
  composePrompt,
  containsBrand,
  substituteBrand,
} from '@/lib/prompt'
import { restaurants } from '@/lib/hydrate'

const BRANDS = restaurants.map((r) => r.name)

describe('composePrompt', () => {
  it('carries the house style verbatim', () => {
    // FR-38 makes the house style a client-accepted deliverable, and
    // AI-IMAGERY.md says not to rewrite it. A reworded line would still
    // generate a plausible image — which is exactly why this is asserted
    // rather than trusted.
    const prompt = composePrompt({
      template: 'recipe',
      slots: { dish: 'a chickpea salad', components: '1 cup chickpeas', vessel: 'bowl' },
    })
    for (const marker of HOUSE_STYLE_MARKERS) expect(prompt).toContain(marker)
  })

  it('selects the camera line from the vessel rather than taking it as input', () => {
    const bowl = composePrompt({
      template: 'recipe',
      slots: { dish: 'x', components: 'y', vessel: 'bowl' },
    })
    const plate = composePrompt({
      template: 'recipe',
      slots: { dish: 'x', components: 'y', vessel: 'plate' },
    })
    expect(bowl).toContain('direct overhead 90-degree view')
    expect(plate).toContain('45-degree three-quarter view')
    expect(bowl).not.toContain('45-degree')
  })

  it('uses the same template for a hack as for a recipe — a hack is a dish', () => {
    const slots = { dish: 'a grilled chicken salad', components: 'greens', vessel: 'bowl' } as const
    expect(composePrompt({ template: 'hack', slots })).toBe(
      composePrompt({ template: 'recipe', slots }),
    )
  })

  it('uses a different template for a restaurant, which is not a dish', () => {
    const prompt = composePrompt({ template: 'restaurant', slots: { cuisine: 'Mexican' } })
    expect(prompt).toContain('interior photograph')
    expect(prompt).toContain('no signage, no menu boards, no branded packaging')
    expect(prompt).not.toContain('single-serving portion')
  })

  it('bans text and people in every template', () => {
    const dish = composePrompt({
      template: 'recipe',
      slots: { dish: 'x', components: 'y', vessel: 'plate' },
    })
    const place = composePrompt({ template: 'restaurant', slots: { cuisine: 'Pizza' } })
    for (const p of [dish, place]) {
      expect(p).toMatch(/no text or numerals/)
      expect(p).toMatch(/logos, brand marks|no people/)
    }
  })
})

describe('substituteBrand', () => {
  it('replaces the brand with its cuisine category', () => {
    const { text, replaced } = substituteBrand(
      "Chick-fil-A grilled nugget salad",
      BRANDS,
      'Fast Food',
    )
    expect(replaced).toEqual(['Chick-fil-A'])
    expect(text).toBe('fast-casual grilled nugget salad')
  })

  it('matches the longest brand first', () => {
    // "Panera" is a prefix of "Panera Bread"; replacing the short one first
    // would leave a stray "Bread" in the subject.
    const { text } = substituteBrand('Panera Bread turkey sandwich', BRANDS, 'Bakery Café')
    expect(text).toBe('Bakery Café fast-casual turkey sandwich')
  })

  it('is case-insensitive and tidies what it leaves behind', () => {
    const { text } = substituteBrand('  CHIPOTLE   burrito bowl', BRANDS, 'Mexican')
    expect(text).toBe('Mexican fast-casual burrito bowl')
  })

  it('leaves a subject with no brand in it alone', () => {
    const { text, replaced } = substituteBrand('lentil soup', BRANDS, 'Unspecified')
    expect(replaced).toEqual([])
    expect(text).toBe('lentil soup')
  })
})

describe('containsBrand', () => {
  it('is the guard that makes the rule enforceable', () => {
    // Without this the substitution is an intention. With it, a prompt that
    // still names a chain cannot reach a provider.
    const clean = composePrompt({
      template: 'hack',
      slots: {
        dish: substituteBrand("Chick-fil-A grilled nugget salad", BRANDS, 'Fast Food').text,
        components: 'grilled nuggets, mixed greens',
        vessel: 'bowl',
      },
    })
    expect(containsBrand(clean, BRANDS)).toBeNull()

    const dirty = composePrompt({
      template: 'hack',
      slots: { dish: "Chick-fil-A nugget salad", components: 'greens', vessel: 'bowl' },
    })
    expect(containsBrand(dirty, BRANDS)).toBe('Chick-fil-A')
  })

  it('catches every seeded restaurant name', () => {
    for (const name of BRANDS) {
      expect(containsBrand(`a photograph of ${name} food`, BRANDS)).toBe(name)
    }
  })
})

describe('reference images', () => {
  const dish = { template: 'recipe' as const, slots: { dish: 'a lentil soup', components: '1 cup lentils', vessel: 'bowl' as const } }
  const LINE = 'Reference images: use only for subject and arrangement; keep the lighting, backdrop, camera and props specified above.'

  it('leaves the prompt byte-identical with no references', () => {
    expect(composePrompt({ ...dish, references: 0 })).toBe(composePrompt(dish))
    expect(composePrompt(dish)).not.toContain('Reference images')
  })
  it('appends the fixed line exactly once when references exist', () => {
    for (const n of [1, 3]) {
      const p = composePrompt({ ...dish, references: n })
      expect(p.endsWith(`\n${LINE}`)).toBe(true)
      expect(p.split(LINE)).toHaveLength(2)
    }
    expect(REFERENCE_LINE).toBe(LINE)
  })
  it('applies to the restaurant template too', () => {
    expect(composePrompt({ template: 'restaurant', slots: { cuisine: 'Mexican' }, references: 2 })).toContain(LINE)
  })
})
