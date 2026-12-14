import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { initialContentItems } from '@/lib/hydrate'
import { activeUsersIn, newSignups } from '@/lib/metrics/users'
import { onboardingCompletionPct } from '@/lib/metrics/engagement'
import {
  PILOT_TARGETS,
  pilotReadout,
  retentionCurve,
  saveRate,
  unseenLiveItems,
  verdictFor,
} from '@/lib/metrics/readout'
import { preset } from '@/lib/metrics/window'
import { tracking } from '@/data/tracking'
import { trackingRate } from '@/lib/metrics/tracking'

const items = initialContentItems()
const range = preset(30)

describe('verdictFor', () => {
  const band = { good: 60, act: 40 }
  it('is on track at the target, needs attention below the floor, watch between', () => {
    expect(verdictFor(60, band)).toBe('good')
    expect(verdictFor(75, band)).toBe('good')
    expect(verdictFor(50, band)).toBe('watch')
    expect(verdictFor(39.9, band)).toBe('act')
  })

  it('gives no verdict without a figure — unknown is not bad', () => {
    expect(verdictFor(null, band)).toBeNull()
  })

  it('treats a falling-activity target as a change, so zero change is on track', () => {
    expect(verdictFor(0, PILOT_TARGETS.activeGrowth)).toBe('good')
    expect(verdictFor(-5, PILOT_TARGETS.activeGrowth)).toBe('watch')
    expect(verdictFor(-25, PILOT_TARGETS.activeGrowth)).toBe('act')
  })
})

describe('pilotReadout', () => {
  const r = pilotReadout(population, items, range, 3)

  it('asks four questions, in the order a pilot is judged', () => {
    expect(r.questions.map((q) => q.key)).toEqual(['showUp', 'setUp', 'comeBack', 'content'])
  })

  it('reads the same figures the detail pages do — nothing is recomputed here', () => {
    const [show, setUp] = r.questions
    expect(show.value).toBe(activeUsersIn(population, range, 0).toLocaleString())
    expect(show.detail).toContain(String(newSignups(population, range)))
    expect(setUp.value).toBe(`${onboardingCompletionPct(population).toFixed(0)}%`)
  })

  it('prints the target beside every verdict', () => {
    for (const q of r.questions) expect(q.target).toMatch(/^Target:/)
  })

  it('save rate is saves over views inside the window', () => {
    const rate = saveRate(population, range)
    expect(rate).not.toBeNull()
    expect(rate!).toBeGreaterThan(0)
    expect(rate!).toBeLessThan(100)
  })

  it('counts unseen live items without counting restaurants', () => {
    const n = unseenLiveItems(population, items, range)
    expect(n).toBeGreaterThanOrEqual(0)
    expect(n).toBeLessThanOrEqual(items.filter((i) => i.status === 'published').length)
  })

  it('ranks actions most urgent first and links every one somewhere', () => {
    const ranks = r.actions.map((a) => a.rank)
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
    for (const a of r.actions) expect(a.href.startsWith('/')).toBe(true)
  })

  it('adds an image action only when images are missing', () => {
    expect(r.actions.some((a) => a.key === 'images')).toBe(true)
    expect(pilotReadout(population, items, range, 0).actions.some((a) => a.key === 'images')).toBe(false)
  })

  it('writes a plain-text summary that says its figures are sample data', () => {
    expect(r.summary).toContain('Pilot read-out — last 30 days')
    expect(r.summary).toContain('sample data')
    expect(r.summary).toContain('Next:')
  })
})

describe('pilotReadout with tracking', () => {
  const r = pilotReadout(population, items, range, 0, tracking)

  it('adds a fifth question, about logging, before the content one', () => {
    expect(r.questions.map((q) => q.key)).toEqual(['showUp', 'setUp', 'comeBack', 'track', 'content'])
  })

  it('reads the same figure the consolidated People page shows', () => {
    const rate = trackingRate(population, tracking, range)!
    expect(r.questions[3].value).toBe(`${rate.toFixed(0)}%`)
    expect(r.questions[3].href).toBe('/users')
  })
})

describe('retentionCurve', () => {
  const curve = retentionCurve(population)

  it('starts at the signup week and never rises above 100%', () => {
    expect(curve[0].label).toBe('Signup week')
    for (const point of curve) {
      expect(point.value).toBeGreaterThanOrEqual(0)
      expect(point.value).toBeLessThanOrEqual(100)
    }
  })

  it('agrees with the week-one figure on the read-out card', () => {
    const week1 = curve.find((c) => c.label === 'Week 1')
    expect(`${week1!.value.toFixed(0)}%`).toBe(
      pilotReadout(population, items, range).questions[2].value,
    )
  })
})
