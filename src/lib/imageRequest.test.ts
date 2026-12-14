import { describe, expect, it } from 'vitest'
import { buildImagePrompt, editInstruction, editLabel, restaurantStyleFor } from '@/lib/imageRequest'

describe('image request helpers', () => {
  it('turns chips and a note into one instruction and a short label', () => {
    expect(editInstruction([], '  ')).toBe('')
    expect(editInstruction(['garnish'], 'warmer sauce')).toBe('remove extra garnishes and props; warmer sauce')
    expect(editLabel(['garnish', 'protein'], 'warmer sauce')).toBe('Show the protein more +2')
    expect(editLabel([], 'a very long request that should be trimmed down for the version label')).toMatch(/…$/)
  })
  it('keeps the prompt, adds style and edits, and always appends the negatives', () => {
    const prompt = buildImagePrompt({ prompt: 'Chicken bowl ', edit: 'fewer garnishes', style: 'plain bowl', negative: 'text, logo' })
    expect(prompt).toBe('Chicken bowl. Restaurant style: plain bowl. Edit request: fewer garnishes. Keep everything else unchanged\n\nNegative prompt: text, logo')
    expect(buildImagePrompt({ prompt: 'Soup', negative: 'text' })).toBe('Soup\n\nNegative prompt: text')
  })
  it('has no style for an unknown restaurant', () => {
    expect(restaurantStyleFor('')).toBe('')
    expect(restaurantStyleFor('No Such Place')).toBe('')
  })
})
