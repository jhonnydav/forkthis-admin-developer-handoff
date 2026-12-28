import { describe, expect, it } from 'vitest'
import {
  KNOWN_POLICY_FIELDS,
  STRUCTURAL_RULES,
  missingFieldEntries,
  missingFieldsFor,
  requiredKeysFor,
  unknownPolicyFields,
} from '@/lib/contentValidation'
import { blankItemFor } from '@/lib/blankItem'
import type { ContentItem } from '@/models/content'

/** A recipe complete on both layers, as a starting point for each case. */
function completeRecipe(): ContentItem {
  const item = blankItemFor('recipe', 'maria.chen')
  if (item.kind !== 'recipe') throw new Error('unreachable')
  return {
    ...item,
    payload: {
      ...item.payload,
      title: 'Test',
      description: 'A test recipe',
      image: '/img/x',
      time: '10 min',
      difficulty: 'Easy',
      ingredients: ['Egg'],
      steps: ['Cook it'],
    },
  }
}

describe('missingFieldsFor', () => {
  it('a blank item of every kind is missing its required fields', () => {
    expect(missingFieldsFor(blankItemFor('recipe', 'maria.chen')).length).toBeGreaterThan(0)
    expect(missingFieldsFor(blankItemFor('hack', 'maria.chen')).length).toBeGreaterThan(0)
    expect(missingFieldsFor(blankItemFor('restaurant', 'maria.chen')).length).toBeGreaterThan(0)
  })

  it('a fully filled recipe has nothing missing under the default policy', () => {
    expect(missingFieldsFor(completeRecipe())).toEqual([])
  })
})

describe('policy layer (Settings requiredForPublish)', () => {
  it('adding a field to the policy genuinely starts blocking', () => {
    const item = completeRecipe() // calories is still 0
    expect(missingFieldsFor(item, ['title'])).toEqual([])
    expect(missingFieldsFor(item, ['title', 'calories'])).toContain('Calories')
  })

  it('removing a field from the policy genuinely stops blocking', () => {
    const item = completeRecipe()
    if (item.kind !== 'recipe') throw new Error('unreachable')
    const noImage = { ...item, payload: { ...item.payload, image: '' } }
    expect(missingFieldsFor(noImage, ['title', 'description', 'image'])).toContain('Image')
    expect(missingFieldsFor(noImage, ['title', 'description'])).not.toContain('Image')
  })

  it('cannot waive a structural rule, whatever the policy says', () => {
    // The whole point of the two layers: an empty policy must not make a
    // recipe with no steps publishable.
    const item = completeRecipe()
    if (item.kind !== 'recipe') throw new Error('unreachable')
    const noSteps = { ...item, payload: { ...item.payload, steps: [] } }
    expect(missingFieldsFor(noSteps, [])).toContain('At least one step')
  })

  it('keeps every structural rule for hacks and restaurants under an empty policy', () => {
    expect(missingFieldsFor(blankItemFor('hack', 'maria.chen'), [])).toEqual(
      expect.arrayContaining(['Restaurant', 'At least one order-script line', 'Pro tip']),
    )
    expect(missingFieldsFor(blankItemFor('restaurant', 'maria.chen'), [])).toEqual(
      expect.arrayContaining(['Name', 'Location', 'Cuisine', 'Hours']),
    )
  })

  it('skips policy fields that do not exist on the kind', () => {
    // A restaurant has no title or calorie count; demanding them would make
    // restaurants permanently unpublishable.
    const restaurant = blankItemFor('restaurant', 'maria.chen')
    const missing = missingFieldsFor(restaurant, ['title', 'calories', 'image'])
    expect(missing).not.toContain('Title')
    expect(missing).not.toContain('Calories')
    expect(missing).not.toContain('Image')
  })

  it('ignores unknown policy fields rather than blocking on them', () => {
    expect(missingFieldsFor(completeRecipe(), ['title', 'nonsense_field'])).toEqual([])
  })

  it('reports unknown policy fields so a typo is visible in Settings', () => {
    expect(unknownPolicyFields(['title', 'nonsense_field'])).toEqual(['nonsense_field'])
    expect(unknownPolicyFields(KNOWN_POLICY_FIELDS)).toEqual([])
  })
})

describe('blankItemFor', () => {
  it('generates distinct ids across calls', () => {
    const a = blankItemFor('hack', 'maria.chen')
    const b = blankItemFor('hack', 'maria.chen')
    expect(a.id).not.toBe(b.id)
  })

  it('never collides with a hydrated seed id shape', () => {
    const item = blankItemFor('recipe', 'maria.chen')
    expect(item.id.startsWith('content_recipe_new_')).toBe(true)
  })

  it('honours the configured default category, for both kinds', () => {
    const recipe = blankItemFor('recipe', 'maria.chen', 'breakfast')
    const hack = blankItemFor('hack', 'maria.chen', 'dessert')
    if (recipe.kind === 'restaurant' || hack.kind === 'restaurant') throw new Error('unreachable')
    expect(recipe.payload.category).toBe('breakfast')
    expect(hack.payload.category).toBe('dessert')
  })

  it('falls back to lunch when no default is given', () => {
    const item = blankItemFor('recipe', 'maria.chen')
    if (item.kind === 'restaurant') throw new Error('unreachable')
    expect(item.payload.category).toBe('lunch')
  })
})

describe('missingFieldEntries (keys for the editor checklist)', () => {
  it('gives every missing field a stable key, policy first then structural', () => {
    const blank = blankItemFor('recipe', 'maria.chen')
    const entries = missingFieldEntries(blank, ['title', 'description', 'image', 'calories'])
    // Difficulty is no longer recorded or required.
    expect(entries.map((e) => e.key)).toEqual([
      'title', 'description', 'image', 'calories', 'time', 'ingredients', 'steps',
    ])
    expect(entries[0]).toEqual({ key: 'title', label: 'Title' })
  })

  it('follows the order of the required list, as missingFieldsFor does', () => {
    const blank = blankItemFor('recipe', 'maria.chen')
    expect(missingFieldEntries(blank, ['image', 'title']).slice(0, 2).map((e) => e.key)).toEqual(['image', 'title'])
  })

  it('keys the structural fields of hacks and restaurants', () => {
    expect(missingFieldEntries(blankItemFor('hack', 'maria.chen'), []).map((e) => e.key)).toEqual([
      'restaurant', 'orderScript', 'proTip', 'whyItWorks',
    ])
    expect(missingFieldEntries(blankItemFor('restaurant', 'maria.chen'), []).map((e) => e.key)).toEqual([
      'name', 'location', 'cuisine', 'hours',
    ])
  })

  it('labels match missingFieldsFor exactly, for every kind and policy', () => {
    const policies = [undefined, [], ['title', 'calories', 'protein', 'carbs', 'fat', 'category', 'bogus']]
    for (const kind of ['recipe', 'hack', 'restaurant'] as const) {
      for (const policy of policies) {
        const item = blankItemFor(kind, 'maria.chen')
        expect(missingFieldEntries(item, policy).map((e) => e.label)).toEqual(missingFieldsFor(item, policy))
      }
    }
    expect(missingFieldEntries(completeRecipe())).toEqual([])
  })
})

describe('retired recipe difficulty', () => {
  it('does not validate absent legacy difficulty on an otherwise complete recipe', () => {
    const recipe = completeRecipe()
    if (recipe.kind !== 'recipe') throw new Error('unreachable')
    expect(missingFieldEntries({...recipe,payload:{...recipe.payload,difficulty:''}})).toEqual([])
    expect(requiredKeysFor(recipe).has('difficulty')).toBe(false)
    expect(STRUCTURAL_RULES.recipe.some(field=>field.key==='difficulty')).toBe(false)
  })
})

describe('requiredKeysFor', () => {
  it('is the applicable policy keys plus the kind structural keys', () => {
    const recipe = blankItemFor('recipe', 'maria.chen')
    expect([...requiredKeysFor(recipe, ['title', 'calories', 'bogus'])]).toEqual([
      'title', 'calories', 'time', 'ingredients', 'steps',
    ])
    // A restaurant has no title: the policy key does not apply to it.
    expect(requiredKeysFor(blankItemFor('restaurant', 'maria.chen'), ['title']).has('title')).toBe(false)
  })
})

describe('STRUCTURAL_RULES (listed read-only in Settings)', () => {
  it('matches what structural validation reports, key for key and label for label, per kind', () => {
    const recipe = blankItemFor('recipe', 'maria.chen')
    if (recipe.kind !== 'recipe') throw new Error('unreachable')
    const blanks: Record<ContentItem['kind'], ContentItem> = {
      recipe: recipe,
      hack: blankItemFor('hack', 'maria.chen'),
      restaurant: blankItemFor('restaurant', 'maria.chen'),
    }
    for (const kind of ['recipe', 'hack', 'restaurant'] as const) {
      expect(STRUCTURAL_RULES[kind]).toEqual(missingFieldEntries(blanks[kind], []))
    }
  })

  it('lists the structural keys requiredKeysFor adds', () => {
    for (const kind of ['recipe', 'hack', 'restaurant'] as const) {
      const keys = [...requiredKeysFor(blankItemFor(kind, 'maria.chen'), [])]
      expect(STRUCTURAL_RULES[kind].map((r) => r.key)).toEqual(keys)
    }
  })
})
