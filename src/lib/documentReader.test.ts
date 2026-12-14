import { describe, expect, it } from 'vitest'
import { candidatesFromPages, fieldsFromText } from '@/lib/documentReader'

describe('document text mapping', () => {
  it('uses document text and leaves unknown fields out', () => {
    const fields = fieldsFromText('Lentil soup\nCalories: 240\nServes two', 'recipe')
    expect(fields.find((field) => field.field === 'title')?.value).toBe('Lentil soup')
    expect(fields.find((field) => field.field === 'calories')?.value).toBe('240')
    expect(fields.some((field) => field.field === 'difficulty')).toBe(false)
  })

  it('refuses a document without readable text', () => {
    expect(() => fieldsFromText('  ', 'recipe')).toThrow('No readable text')
  })

  it('separates explicit recipe headings and keeps the source page', () => {
    const results = candidatesFromPages(['Recipe: Soup\nCalories: 240\nRecipe: Salad\nCalories: 180'], 'recipe')
    expect(results).toHaveLength(2)
    expect(results.map((item) => item.fields[0].value)).toEqual(['Soup', 'Salad'])
    expect(results[1].sourceText).toContain('Calories: 180')
    expect(results[1].sourcePage).toBe(1)
  })
})
