import { describe, expect, it } from 'vitest'
import { cameraLabel, stepOf, summaryOf, withReferences } from '@/components/studio/studioHelpers'

describe('stepOf', () => {
  it('walks describe → generate → compare → approve', () => {
    expect(stepOf({ pending: false, runs: 0, selected: false })).toBe('describe')
    expect(stepOf({ pending: true, runs: 0, selected: false })).toBe('generate')
    expect(stepOf({ pending: false, runs: 1, selected: false })).toBe('compare')
    expect(stepOf({ pending: false, runs: 1, selected: true })).toBe('approve')
  })

  it('keeps showing the chosen image while another run generates', () => {
    expect(stepOf({ pending: true, runs: 1, selected: true })).toBe('approve')
  })
})

describe('labels', () => {
  it('names the camera from the vessel, and a restaurant is eye level', () => {
    expect(cameraLabel('recipe', 'bowl')).toBe('Overhead 90°')
    expect(cameraLabel('recipe', 'plate')).toBe('45° three-quarter')
    expect(cameraLabel('restaurant', 'bowl')).toBe('Eye level')
  })

  it('summarises a run and counts its references', () => {
    const s = { dish: 'Chicken bowl', components: 'x', vessel: 'bowl' as const, cuisine: 'Mexican' }
    expect(summaryOf('recipe', s)).toBe('Chicken bowl · bowl')
    expect(summaryOf('restaurant', s)).toBe('Mexican interior')
    expect(withReferences('a', ['1', '2'])).toBe('a · 2 references')
    expect(withReferences('a', undefined)).toBe('a')
  })
})
