import { describe, expect, it } from 'vitest'
import { compileStudioPrompt, editConstraintMessage, resolveBrief } from './studioBrief'

describe('Image Studio prompts', () => {
  it('builds four distinct Recipe instructions without changing the overhead rule', () => {
    const result = resolveBrief({ kind: 'recipe', text: 'Tomato lentil soup — lentils, tomatoes and carrots' })
    if (!('brief' in result)) throw new Error(result.question)
    expect(result.brief).toMatchObject({ cameraAngle: 'overhead_90deg', vessel: 'plain_dishware', background: '#FFFFFF' })
    const prompts = Array.from({ length: 4 }, (_, option) => compileStudioPrompt(result.brief, option))
    expect(new Set(prompts).size).toBe(4)
    for (const prompt of prompts) expect(prompt).toMatch(/90° directly overhead.+no props/i)
    expect(prompts[0]).toContain('lentils, tomatoes and carrots')
  })

  it('uses eye level and unbranded packaging for a named Fast Hack', () => {
    const result = resolveBrief({ kind: 'fast_hack', restaurant: 'Chick-fil-A', text: 'Crispy Chicken Sandwich — lettuce, pickles; omit sauce' })
    if (!('brief' in result)) throw new Error(result.question)
    expect(result.brief.cameraAngle).toBe('eye_level_0deg')
    expect(compileStudioPrompt(result.brief)).toMatch(/inside plain, clear, unbranded food packaging/)
    expect(compileStudioPrompt(result.brief)).toContain('omit sauce')
  })

  it('asks one missing thing, preserves the answer and does not re-ask the dish', () => {
    const data = { kind: 'recipe' as const, text: 'Chicken — chopped chicken, carrots and potatoes' }
    expect(resolveBrief(data)).toMatchObject({ missing: 'form' })
    expect(resolveBrief({ ...data, answers: { form: 'bowl' } })).toMatchObject({
      brief: { dish: 'Chicken', cameraAngle: 'overhead_90deg', visibleDetails: 'chopped chicken, carrots and potatoes' },
    })
    expect(resolveBrief({kind: 'fast_hack', text: 'something'})).toMatchObject({ missing: 'dish' })
    expect(resolveBrief({kind: 'fast_hack', text: 'Custom bowl'})).toMatchObject({ missing: 'ingredients' })
    expect(resolveBrief({kind: 'fast_hack', text: 'Custom bowl', answers: { ingredients: 'Rice, beans and salsa' } })).toHaveProperty('brief')
  })

  it('keeps visual guardrails on chat edits', () => {
    expect(editConstraintMessage('Switch to a black background')).toContain('white background')
    expect(editConstraintMessage('Use a side view')).toBeTruthy()
    expect(editConstraintMessage('Make the lighting brighter')).toBeUndefined()
  })
})
