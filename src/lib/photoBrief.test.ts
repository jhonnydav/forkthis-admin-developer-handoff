import { describe, expect, it } from 'vitest'
import { findConflicts, resolveConflicts, validateBrief, type DishFacts, type PhotoBrief } from '@/lib/photoBrief'

const soup: DishFacts = { name: 'Tomato soup', ingredients: ['tomatoes', 'olive oil', 'garlic'], camera: 'overhead' }
const sandwich: DishFacts = { name: 'Crispy chicken sandwich', ingredients: ['crispy chicken', 'brioche bun', 'pickles'], camera: 'eye_level', excluded: ['cilantro'] }

describe('findConflicts', () => {
  it('lets a compliant idea through untouched', () => {
    expect(findConflicts('A cozy bowl of tomato soup with dramatic lighting on white', soup)).toEqual([])
    expect(findConflicts('tomato soup in a white bowl', soup)).toEqual([])
  })

  it('catches a black table, keeps the lighting and rewrites to white', () => {
    const [conflict] = findConflicts('Put the soup on a black table with dramatic lighting', soup)
    expect(conflict.kind).toBe('background')
    expect(conflict.message).toContain('white backgrounds')
    expect(conflict.keepLabel).toBe('Use white background')
    expect(conflict.rewritten).toContain('white background')
    expect(conflict.rewritten).toContain('dramatic lighting')
  })

  it('refuses overhead on an eye-level dish and the reverse', () => {
    expect(findConflicts('make this overhead', sandwich).map(c => c.kind)).toContain('camera')
    expect(findConflicts('from the side', soup).map(c => c.kind)).toContain('camera')
    expect(findConflicts('overhead', soup)).toEqual([])
  })

  it('flags an ingredient the dish lacks, and one the catalogue excludes', () => {
    const missing = findConflicts('Add basil', soup)
    expect(missing[0].kind).toBe('ingredient')
    expect(missing[0].message).toContain('not in this dish')
    const blocked = findConflicts('Add cilantro', sandwich)
    expect(blocked[0].message).toContain('excluded')
    expect(findConflicts('with extra pickles', sandwich)).toEqual([])
  })

  it('does not invent restaurant packaging', () => {
    expect(findConflicts('Put it in the restaurant’s box', sandwich).length + findConflicts('Put it in the Chipotle box', sandwich).length).toBeGreaterThan(0)
    expect(findConflicts('in the Chipotle box', { ...sandwich, hasPackagingReference: true })).toEqual([])
  })

  it('keeps the compatible part when only part clashes', () => {
    const idea = 'A cozy bowl of tomato soup with dramatic lighting on a black table'
    const conflicts = findConflicts(idea, soup)
    const kept = resolveConflicts(idea, conflicts)
    expect(kept).toContain('dramatic lighting')
    expect(kept).not.toContain('black')
    expect(findConflicts(kept, soup)).toEqual([])
  })
})

describe('validateBrief', () => {
  const brief: PhotoBrief = {
    mode: 'generate', contentType: 'fast_hack', rulebookVersion: 'photo_v1',
    food: { name: 'Crispy chicken sandwich', visible: ['brioche bun'], omit: ['cilantro'] },
    camera: 'eye_level', vessel: { type: 'clear_takeaway', foodInside: true },
    canvas: { background: 'white', cropPreset: 'app_card' }, preferences: [], variant: 'crust texture',
    referenceAssetIds: [], parentImageVersionId: null,
  }
  it('accepts a compliant brief', () => expect(validateBrief(brief)).toEqual([]))
  it('rejects restaurant packaging with no reference, and an edit with no parent', () => {
    expect(validateBrief({ ...brief, vessel: { type: 'restaurant_box', foodInside: true } })).toHaveLength(1)
    expect(validateBrief({ ...brief, mode: 'edit' })).toHaveLength(1)
  })
})
