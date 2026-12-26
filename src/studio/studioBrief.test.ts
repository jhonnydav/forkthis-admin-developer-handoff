import { describe, expect, it } from 'vitest'
import { compileStudioPrompt, editConstraintMessage, resolveBrief } from './studioBrief'

describe('Image Studio prompts', () => {
  it('builds four distinct Recipe instructions without changing the overhead rule', () => {
    const result = resolveBrief({ kind: 'recipe', text: 'Tomato lentil soup — lentils, tomatoes and carrots' })
    if (!('brief' in result)) throw new Error(result.question)
    expect(result.brief).toMatchObject({ cameraAngle: 'overhead_90deg', vessel: 'plain_dishware', background: '#F7F7F7' })
    const prompts = Array.from({ length: 4 }, (_, option) => compileStudioPrompt(result.brief, option))
    expect(new Set(prompts).size).toBe(4)
    for (const prompt of prompts) expect(prompt).toMatch(/straight down at exactly 90 degrees[\s\S]+extra props/i)
    expect(prompts[0]).toContain('lentils, tomatoes and carrots')
  })

  it('uses eye level and unbranded packaging for a named Fast Hack', () => {
    const result = resolveBrief({ kind: 'fast_hack', restaurant: 'Chick-fil-A', text: 'Crispy Chicken Sandwich — lettuce, pickles; omit sauce' })
    if (!('brief' in result)) throw new Error(result.question)
    expect(result.brief.cameraAngle).toBe('eye_level_0deg')
    expect(compileStudioPrompt(result.brief)).toMatch(/foil-lined paper pouch[\s\S]+completely blank/)
    expect(compileStudioPrompt(result.brief)).toContain('omit sauce')
  })

  it('takes packaging and angle from the restaurant, without naming the brand', () => {
    const bowl = resolveBrief({ kind: 'fast_hack', restaurant: 'Chipotle', text: 'Double chicken burrito bowl' })
    if (!('brief' in bowl)) throw new Error(bowl.question)
    expect(bowl.brief).toMatchObject({ cameraAngle: 'overhead_90deg', foodType: 'bowl' })
    const prompt = compileStudioPrompt(bowl.brief)
    expect(prompt).toContain('moulded-fibre bowl')
    expect(prompt).toContain('#F7F7F7')
    expect(prompt).not.toContain('Chipotle')
    expect(resolveBrief({ kind: 'fast_hack', restaurant: "McDonald's", text: 'Big Mac' }))
      .toMatchObject({ brief: { cameraAngle: 'eye_level_0deg', packaging: expect.stringContaining('clamshell') } })
  })

  it('keeps restaurant packaging after the form question, and picks a fitting fallback', () => {
    const asked = { kind: 'fast_hack' as const, restaurant: 'Chipotle', text: 'Double chicken' }
    expect(resolveBrief(asked)).toMatchObject({ missing: 'form' })
    expect(resolveBrief({ ...asked, answers: { form: 'bowl' } })).toMatchObject({ brief: { packaging: expect.stringContaining('moulded-fibre') } })
    const prompt = (kind: 'recipe' | 'fast_hack', text: string, presetAngle?: 'eye_level_0deg' | 'overhead_90deg') => {
      const result = resolveBrief({ kind, text, presetAngle })
      if (!('brief' in result)) throw new Error(result.question)
      return compileStudioPrompt(result.brief)
    }
    const plated = resolveBrief({ kind: 'fast_hack', text: 'Double chicken', answers: { form: 'on a plate' } })
    if (!('brief' in plated)) throw new Error(plated.question)
    expect(compileStudioPrompt(plated.brief)).toContain('moulded-fibre takeout tray')
    expect(prompt('fast_hack', 'Pepperoni pizza')).toContain('pizza box')
    expect(prompt('fast_hack', 'Buffalo wings')).toContain('paper-lined takeout tray')
    expect(prompt('fast_hack', 'Vanilla milkshake')).toContain('clear plastic cup')
    expect(prompt('recipe', 'Banana protein shake')).toContain('plain clear glass')
    expect(prompt('recipe', 'Chicken dinner plate')).toContain('ivory ceramic bowl or plate')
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

  it('preserves a side and dip beyond the short display title without another question', () => {
    const text = 'Chicken shawarma wrap with roasted chicken, flatbread, sliced cucumber and chopped tomatoes, a small portion of pickled onion, with a side of fries and garlic dip'
    const result = resolveBrief({kind:'fast_hack', text})
    if (!('brief' in result)) throw new Error(result.question)
    expect(compileStudioPrompt(result.brief)).toContain('with a side of fries and garlic dip')
  })

  it('keeps visual guardrails on chat edits', () => {
    expect(editConstraintMessage('Switch to a black background')).toContain('grey background')
    expect(editConstraintMessage('Use a side view')).toBeTruthy()
    expect(editConstraintMessage('Make the lighting brighter')).toBeUndefined()
  })
})
