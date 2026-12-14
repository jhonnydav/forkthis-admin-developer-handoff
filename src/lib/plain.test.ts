import { describe, expect, it } from 'vitest'
import { changeWords, leaderSentence, people, plural, trendSentence } from '@/lib/plain'

describe('changeWords', () => {
  it('says up, down, or about the same — and nothing for no baseline', () => {
    expect(changeWords(12.4)).toBe('up 12%')
    expect(changeWords(-5.2)).toBe('down 5%')
    expect(changeWords(1.2)).toBe('about the same')
    expect(changeWords(null)).toBeNull()
  })
})

describe('trendSentence', () => {
  it('reads as a sentence a client could say aloud', () => {
    expect(trendSentence('Active people', 80.1, 30)).toBe('Active people are up 80% on the previous 30 days.')
    expect(trendSentence('Active people', 0.5, 30)).toBe('Active people are about the same as the previous 30 days.')
  })

  it('admits when there is nothing to compare with', () => {
    expect(trendSentence('Visits', null, 30)).toContain('nothing earlier to compare')
  })
})

describe('helpers', () => {
  it('names the leader, and is silent when there is none', () => {
    expect(leaderSentence([{ label: 'Meals', value: 60 }, { label: 'Water', value: 30 }], (n) => `${n}%`)).toBe(
      'Meals is the most common, at 60%.',
    )
    expect(leaderSentence([], (n) => String(n))).toBeNull()
  })

  it('pluralises', () => {
    expect(people(1)).toBe('1 person')
    expect(people(2)).toBe('2 people')
    expect(plural(1, 'visit')).toBe('1 visit')
    expect(plural(1200, 'visit')).toBe('1,200 visits')
  })
})
