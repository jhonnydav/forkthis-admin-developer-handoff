import { beforeEach, describe, expect, it } from 'vitest'
import { compileStudioPrompt, saveStudioPresetEdits, STUDIO_PRESETS, type StudioPromptInput } from '@/lib/studioPrompt'

const input: StudioPromptInput = {
  mealType: 'fast-hack', form: 'tall', pizzaAngle: 'overhead',
  name: 'Chipotle stacked taco', count: '3 tacos', modifications: ['double protein'],
  sauces: 'small dip on the side', preset: 'Chipotle', fixes: ['logo'], fixNote: '',
}

beforeEach(() => localStorage.clear())

describe('studio prompt rules', () => {
  it('locks the tall angle, strips chains, and applies packaging and anti-logo remediation', () => {
    expect(STUDIO_PRESETS.map(({ name }) => name)).toEqual(expect.arrayContaining(['Chipotle', 'In-N-Out Burger', 'Subway', "Jimmy John's"]))
    const p = compileStudioPrompt(input)
    expect(p.camera).toBe('side')
    expect(p.positive).toContain('strict eye-level side view')
    expect(p.positive).toContain('3 tacos')
    expect(p.positive).toContain('natural fibre bowl')
    expect(p.positive).toContain('double protein')
    expect(p.negative).toContain('ceramic or glass plates beneath packaging')
    expect(p.negative).toContain('stray pepper specks')
    expect(p.positive + p.negative).not.toMatch(/chipotle/i)
  })
  it('holds the overhead lock despite a side fix and skips takeaway rules for recipes', () => {
    const p = compileStudioPrompt({ ...input, mealType: 'recipe', form: 'bowl', fixes: ['plate', 'side'] })
    expect(p.camera).toBe('overhead')
    expect(p.positive).toContain('white ceramic')
    expect(p.positive).not.toMatch(/\b0-degree|no plate|natural fibre bowl/)
  })
  it('permits both pizza angles without changing the plain pizza box', () => {
    const p = compileStudioPrompt({ ...input, form: 'pizza', pizzaAngle: 'side' })
    expect(p.camera).toBe('side')
    expect(p.positive).toContain('open plain unbranded kraft pizza box')
    expect(compileStudioPrompt({ ...input, form: 'pizza' }).camera).toBe('overhead')
  })
  it('applies saved preset edits and adds global exclusions without dropping the base exclusions', () => {
    expect(saveStudioPresetEdits({ global: 'plastic cutlery\ngray floor', byName: { Chipotle: { packaging: 'unprinted cardboard', exclusions: ['metal clasps'] } } })).toBe(true)
    const p = compileStudioPrompt({ ...input, name: 'McDonald’s tall stack', fixNote: 'Avoid the Popeyes logo' })
    expect(p.positive).toContain('unprinted cardboard')
    expect(p.negative).toContain('metal clasps')
    expect(p.negative).toContain('plastic cutlery')
    expect(p.negative.match(/gray floor/g)).toHaveLength(1)
    expect(p.positive + p.negative).not.toMatch(/McDonald|Popeyes/i)
  })
})
