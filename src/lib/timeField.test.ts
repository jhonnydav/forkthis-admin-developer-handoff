import { describe, expect, it } from 'vitest'
import { formatMinutes, isMinutesValue, minutesOf } from '@/lib/timeField'

describe('isMinutesValue', () => {
  it('accepts empty and plain "N min" values', () => {
    expect(isMinutesValue('')).toBe(true)
    expect(isMinutesValue('35 min')).toBe(true)
    expect(isMinutesValue('  5MIN ')).toBe(true)
  })

  it('rejects anything the minutes input could not write back unchanged', () => {
    expect(isMinutesValue('5 min + overnight')).toBe(false)
    expect(isMinutesValue('1 hour')).toBe(false)
    expect(isMinutesValue('35')).toBe(false)
  })
})

describe('minutesOf', () => {
  it('extracts the number, or empty', () => {
    expect(minutesOf('35 min')).toBe('35')
    expect(minutesOf('')).toBe('')
    expect(minutesOf('5 min + overnight')).toBe('')
  })
})

describe('formatMinutes', () => {
  it('writes the stored string shape', () => {
    expect(formatMinutes('35')).toBe('35 min')
    expect(formatMinutes('')).toBe('')
  })

  it('ignores non-digits instead of storing them', () => {
    expect(formatMinutes('4a0')).toBe('40 min')
    expect(formatMinutes('abc')).toBe('')
  })

  it('round-trips every minutes value through minutesOf', () => {
    for (const v of ['10 min', '5 min', '']) expect(formatMinutes(minutesOf(v))).toBe(v)
  })
})
