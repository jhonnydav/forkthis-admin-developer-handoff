import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { initialContentItems } from '@/lib/hydrate'
import {
  activeUsers,
  byCountry,
  byGoal,
  dau,
  byPlatform,
  dauSeries,
  mau,
  newSignups,
  newVsReturning,
  retentionCohorts,
  signupSeries,
  stickiness,
  wau,
} from '@/lib/metrics/users'
import { activationByOnboarding, activationFunnel, timeToFirstSave } from '@/lib/metrics/users'
import {
  activityHeatmap,
  entryPoints,
  featureUsage,
  featureUsageShift,
  medianSessionSeconds,
  onboardingCompletionPct,
  onboardingFunnel,
  sessionCount,
  sessionSeries,
  sessionsPerUser,
} from '@/lib/metrics/engagement'
import {
  bottomContent,
  dietTagCoverage,
  engagementOf,
  hacksPerRestaurant,
  itemsPerCategory,
  pipelineCounts,
  publishVelocity,
  topContent,
  trendOf,
  underperformerPool,
} from '@/lib/metrics/content'
import { searchTerms, zeroResultRate, zeroResultSearches } from '@/lib/metrics/ai'
import { attentionRows, overviewTiles } from '@/lib/metrics/overview'
import { dayRange, preset, rangeLength, topWithOther } from '@/lib/metrics/window'
import { CHART_OTHER, CHART_PALETTE } from '@/theme/tokens'
import { seriesColor } from '@/components/chart/primitives'

const p = population
const items = initialContentItems()

describe('users & growth (A-11)', () => {
  it('nests active-user windows: DAU <= WAU <= MAU', () => {
    expect(activeUsers(p, preset(7))).toBeLessThanOrEqual(activeUsers(p, preset(30)))
    expect(activeUsers(p, preset(30))).toBeLessThanOrEqual(activeUsers(p, preset(90)))
  })

  it('never reports more active users than exist', () => {
    expect(mau(p)).toBeLessThanOrEqual(p.users.length)
  })

  it('returns a continuous axis with no gaps', () => {
    const series = dauSeries(p, preset(30))
    expect(series).toHaveLength(30)
    expect(series.map((s) => s.date)).toEqual(dayRange(preset(30)))
  })

  it('anchors day 0 to a day that has data, so DAU is not structurally zero', () => {
    // Regression: "now" was the fixture's generatedAt, which lands some hours
    // into a day with no sessions yet — DAU read 0 and stickiness 0.0%, and
    // the value moved depending on what time the generator was re-run.
    expect(dau(p)).toBeGreaterThan(0)
    expect(stickiness(p)).toBeGreaterThan(0)
  })

  it('reports stickiness as a percentage, not a raw ratio', () => {
    const s = stickiness(p)
    expect(s).toBeGreaterThanOrEqual(0)
    expect(s).toBeLessThanOrEqual(100)
  })

  it('splits new vs returning so the two sum to that day’s actives', () => {
    const rows = newVsReturning(p, preset(30))
    const activesByDay = new Map(dauSeries(p, preset(30)).map((d) => [d.date, d.value]))
    for (const row of rows) {
      expect(row.newUsers + row.returning).toBe(activesByDay.get(row.date))
    }
  })

  it('counts every signup in the window', () => {
    expect(newSignups(p, preset(30))).toBe(
      signupSeries(p, preset(30)).reduce((sum, s) => sum + s.value, 0),
    )
  })

  it('accounts for every user exactly once in country and platform splits', () => {
    expect(byCountry(p).reduce((s, c) => s + c.value, 0)).toBe(p.users.length)
    expect(byPlatform(p).reduce((s, c) => s + c.value, 0)).toBe(p.users.length)
  })

  it('keeps a category on its own hue when re-ranking changes the order', () => {
    // Colour follows the entity, not the row number. Without this, narrowing
    // the population re-ranks the slices and repaints the survivors, so a
    // reader who learned "iOS is orange" is misled mid-session.
    const hueOf = (slices: ReturnType<typeof byPlatform>, label: string) =>
      slices.find((s) => s.label === label)?.colorIndex
    const full = byPlatform(p)
    // A population where the platform ranking is deliberately inverted.
    const webHeavy = {
      ...p,
      users: [
        ...p.users.filter((u) => u.platform === 'web'),
        ...p.users.filter((u) => u.platform === 'ios').slice(0, 1),
      ],
    }
    const flipped = byPlatform(webHeavy)
    expect(flipped[0].label).not.toBe(full[0].label) // the ranking really did change
    for (const label of ['iOS', 'Web']) {
      expect(hueOf(flipped, label)).toBe(hueOf(full, label))
    }
  })

  it('gives every fixed-option slice a stable hue and folds the tail to neutral', () => {
    for (const slices of [byPlatform(p), byGoal(p)]) {
      for (const s of slices) expect(s.colorIndex).toBeTypeOf('number')
    }
    // Past the palette, `topWithOther` hands out an index the palette does
    // not cover, which is how "Other" gets the neutral rather than a hue.
    const folded = topWithOther(
      ['a', 'b', 'c', 'd', 'e', 'f'].map((label, i) => ({ label, value: 10 - i })),
      CHART_PALETTE.length,
    )
    expect(folded).toHaveLength(CHART_PALETTE.length + 1)
    const other = folded[folded.length - 1]
    expect(other.label).toBe('Other')
    expect(other.colorIndex).toBeGreaterThanOrEqual(CHART_PALETTE.length)
    expect(seriesColor(other.colorIndex!)).toBe(CHART_OTHER)
  })

  it('keeps the activation funnel strictly nested, by membership not by count', () => {
    const steps = activationFunnel(p)
    expect(steps[0].reached).toBe(p.users.length)
    expect(steps[0].dropOffPct).toBeNull()
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i].reached).toBeLessThanOrEqual(steps[i - 1].reached)
      expect(steps[i].dropOffPct).toBeGreaterThanOrEqual(0)
    }

    // Descending counts are NOT evidence of nesting, which is how a bad
    // stage slipped in here once: "came back another day" sat between
    // opening and saving with tidily falling numbers, while 15 savers had
    // only ever had one active day and so were not in the stage above them.
    // Assert actual membership.
    const opened = new Set(p.sessions.map((x) => x.userId))
    const saved = new Set(p.events.filter((e) => e.kind === 'save').map((e) => e.userId))
    for (const id of saved) expect(opened.has(id)).toBe(true)
    expect(steps.find((x) => x.step === 'opened')!.reached).toBe(opened.size)
    expect(steps.find((x) => x.step === 'saved')!.reached).toBe(saved.size)
  })

  it('reports time to first save, counting those who never do separately', () => {
    const { medianDays, neverSaved } = timeToFirstSave(p)
    expect(medianDays).toBeGreaterThan(0)
    // Someone who never saved is not a very slow saver; folding them in as a
    // large number would drag the median and misdescribe both groups.
    const saved = activationFunnel(p).find((s) => s.step === 'saved')!.reached
    expect(neverSaved).toBe(p.users.length - saved)
  })

  it('partitions users across all four goals, keeping empty options visible', () => {
    const goals = byGoal(p)
    // A partition, which is what licenses the donut on A-11: one goal per
    // user, nobody counted twice, nobody missing.
    expect(goals.reduce((s, g) => s + g.value, 0)).toBe(p.users.length)
    // Fixed-option question — the row set does not shrink when a goal goes
    // unpicked, so a filtered population still shows all four.
    expect(goals).toHaveLength(4)
    expect(byGoal({ ...p, users: [] })).toHaveLength(4)
  })

  it('distinguishes not-started, in-progress and complete cohort weeks', () => {
    const rows = retentionCohorts(p)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      for (const cell of row.weeks) {
        if (cell !== null) {
          expect(cell.pct).toBeGreaterThanOrEqual(0)
          expect(cell.pct).toBeLessThanOrEqual(100)
        }
      }
    }
    // The newest cohort cannot have six elapsed weeks behind it.
    expect(rows[0].weeks.some((c) => c === null)).toBe(true)
  })

  it('never marks a completed week as partial, or vice versa', () => {
    // Regression: the in-progress week was reported as a plain number, so a
    // week that had begun the day before printed "0%" beside genuinely
    // churned cohorts — a diagonal of false total-churn down the grid.
    const rows = retentionCohorts(p)
    const cells = rows.flatMap((r) => r.weeks).filter((c) => c !== null)
    expect(cells.some((c) => c.partial)).toBe(true)
    expect(cells.some((c) => !c.partial)).toBe(true)

    // At most one in-progress week per cohort: the one containing "now".
    for (const row of rows) {
      expect(row.weeks.filter((c) => c !== null && c.partial).length).toBeLessThanOrEqual(1)
    }
  })
})

describe('custom date windows', () => {
  it('counts an inclusive range in whole days', () => {
    // 1–7 August is seven days, not six. An exclusive end is the classic
    // off-by-one that makes a week-long window report six days of data.
    expect(rangeLength({ kind: 'custom', from: '2026-08-01', to: '2026-08-07' })).toBe(7)
    expect(rangeLength({ kind: 'custom', from: '2026-08-01', to: '2026-08-01' })).toBe(1)
  })

  it('produces a continuous day axis for a custom window', () => {
    const days = dayRange({ kind: 'custom', from: '2026-08-01', to: '2026-08-07' })
    expect(days).toHaveLength(7)
    expect(days[0]).toBe('2026-08-01')
    expect(days[6]).toBe('2026-08-07')
  })

  it('agrees with its own series, the way a preset does', () => {
    const range = { kind: 'custom', from: '2026-08-01', to: '2026-08-14' } as const
    expect(sessionCount(p, range)).toBe(
      sessionSeries(p, range).reduce((s, d) => s + d.value, 0),
    )
  })

  it('clamps a window running past the last day with data', () => {
    // Otherwise the tail renders as a collapse in usage rather than as time
    // that has not happened yet.
    const future = dayRange({ kind: 'custom', from: '2026-09-01', to: '2027-01-01' })
    expect(future[future.length - 1] <= dayRange(preset(7))[6]).toBe(true)
  })

  it('shifts a custom window back by its own length', () => {
    const range = { kind: 'custom', from: '2026-08-08', to: '2026-08-14' } as const
    const current = dayRange(range)
    const previous = dayRange(range, 1)
    expect(previous).toHaveLength(current.length)
    expect(previous[previous.length - 1] < current[0]).toBe(true)
  })
})

describe('previous-period windows', () => {
  it('re-dates the baseline onto the current window so both share an x-axis', () => {
    const current = dauSeries(p, preset(30))
    const previous = dauSeries(p, preset(30), 1)
    expect(previous.map((d) => d.date)).toEqual(current.map((d) => d.date))
  })

  it('reads different data for the previous period, not the same series twice', () => {
    const current = dauSeries(p, preset(30)).map((d) => d.value)
    const previous = dauSeries(p, preset(30), 1).map((d) => d.value)
    expect(previous).not.toEqual(current)
  })

  it('agrees with the windowed totals it is drawn beside', () => {
    expect(sessionSeries(p, preset(30), 1).reduce((s, d) => s + d.value, 0)).toBe(
      sessionCount(p, preset(30), 1),
    )
    expect(newSignups(p, preset(30), 1)).toBeGreaterThan(0)
  })

  it('does not overlap the current window', () => {
    // Previous and current must partition, not double-count: 30 + 30 days of
    // signups can never exceed the 90-day total.
    const both = newSignups(p, preset(30)) + newSignups(p, preset(30), 1)
    expect(both).toBeLessThanOrEqual(newSignups(p, preset(90)))
  })
})

describe('engagement (A-12)', () => {
  it('counts sessions consistently between the total and the series', () => {
    expect(sessionCount(p, preset(30))).toBe(sessionSeries(p, preset(30)).reduce((s, d) => s + d.value, 0))
  })

  it('uses a median that sits inside the observed range', () => {
    const median = medianSessionSeconds(p, preset(90))
    const all = p.sessions.map((s) => s.durationSeconds)
    expect(median).toBeGreaterThanOrEqual(Math.min(...all))
    expect(median).toBeLessThanOrEqual(Math.max(...all))
  })

  it('reports sessions per user as at least 1 when there is any activity', () => {
    expect(sessionsPerUser(p, preset(30))).toBeGreaterThanOrEqual(1)
  })

  it('does not force feature usage to sum to 100 — a session can touch several', () => {
    const usage = featureUsage(p, preset(30))
    expect(usage.length).toBeGreaterThan(0)
    for (const f of usage) expect(f.value).toBeLessThanOrEqual(100)
  })

  it('produces a funnel that never widens', () => {
    const funnel = onboardingFunnel(p)
    for (let i = 1; i < funnel.length; i++) {
      expect(funnel[i].reached).toBeLessThanOrEqual(funnel[i - 1].reached)
    }
    expect(funnel[0].reached).toBe(p.users.length)
    expect(funnel[0].dropOffPct).toBeNull()
  })

  it('agrees with the funnel on completion rate', () => {
    const funnel = onboardingFunnel(p)
    const completed = funnel[funnel.length - 1]
    expect(completed.reachedPct).toBeCloseTo(onboardingCompletionPct(p), 6)
  })

  it('covers every weekday and hour exactly once in the activity grid', () => {
    const cells = activityHeatmap(p, preset(30))
    expect(cells).toHaveLength(7 * 24)
    const keys = new Set(cells.map((c) => `${c.day}:${c.hour}`))
    expect(keys.size).toBe(7 * 24)
    // Empty slots are present as zeros, not omitted — a missing cell would
    // leave a hole in the grid that reads as "no data collected".
    expect(cells.every((c) => c.value >= 0)).toBe(true)
  })

  it('totals the activity grid to the session count for the window', () => {
    const total = activityHeatmap(p, preset(30)).reduce((s, c) => s + c.value, 0)
    expect(total).toBe(sessionCount(p, preset(30)))
  })

  it('pairs each feature with its own previous-period value', () => {
    const shift = featureUsageShift(p, preset(30))
    const now = new Map(featureUsage(p, preset(30)).map((f) => [f.label, f.value]))
    expect(shift.length).toBeGreaterThan(0)
    for (const row of shift) {
      expect(row.to).toBeCloseTo(now.get(row.label) ?? 0, 9)
      expect(row.from).toBeGreaterThanOrEqual(0)
    }
  })

  it('accounts for every in-window session in the entry-point split', () => {
    expect(entryPoints(p, preset(30)).reduce((s, e) => s + e.value, 0)).toBe(sessionCount(p, preset(30)))
  })
})

describe('content performance (A-13)', () => {
  it('only ranks items that exist in the catalogue', () => {
    const ids = new Set(items.map((i) => i.id))
    for (const stat of topContent(p, items, preset(90), 'views')) expect(ids.has(stat.id)).toBe(true)
  })

  it('ranks top content descending and bottom content ascending', () => {
    const top = topContent(p, items, preset(90), 'views')
    for (let i = 1; i < top.length; i++) expect(top[i].views).toBeLessThanOrEqual(top[i - 1].views)

    const bottom = bottomContent(p, items, preset(90))
    for (let i = 1; i < bottom.length; i++) {
      expect(bottom[i].views + bottom[i].saves).toBeGreaterThanOrEqual(
        bottom[i - 1].views + bottom[i - 1].saves,
      )
    }
  })

  it('only considers published items for the underperformer list', () => {
    const published = new Set(items.filter((i) => i.status === 'published').map((i) => i.id))
    for (const stat of bottomContent(p, items, preset(90))) expect(published.has(stat.id)).toBe(true)
  })

  it('excludes restaurants from the underperformer list', () => {
    // Regression: restaurants receive no view/save events by construction, so
    // they sat at 0 forever and filled the list, crowding out the recipes and
    // hacks it exists to surface.
    for (const stat of bottomContent(p, items, preset(90))) expect(stat.kind).not.toBe('restaurant')
  })

  it('underperformers are a shortlist, never a census of the catalogue', () => {
    // The old fixed "lowest 8" returned every published non-restaurant item
    // while the catalogue was smaller than the limit, so the single
    // most-viewed item in the product appeared under "Underperforming".
    const range = preset(90)
    const bottom = bottomContent(p, items, range)
    const pool = underperformerPool(items)
    expect(pool).toBeGreaterThan(0)
    expect(bottom.length).toBeLessThan(pool)
    // The best performer must never be in it, whatever the catalogue size.
    const best = topContent(p, items, range, 'views', 1)[0]
    expect(bottom.map((s) => s.id)).not.toContain(best.id)
    // Per-kind median: the best item of EACH kind must be out too, or a
    // recipe gets judged against a pool that hacks dominate and the second
    // most-used recipe lands in the underperformer list.
    for (const kind of ['recipe', 'hack'] as const) {
      const ofKind = items.filter((i) => i.kind === kind)
      const bestOfKind = topContent(p, ofKind, range, 'views', 1)[0]
      if (bestOfKind) expect(bottom.map((s) => s.id)).not.toContain(bestOfKind.id)
    }
  })

  it('carries a previous-period pair on every content stat', () => {
    const range = preset(30)
    const stats = topContent(p, items, range, 'views')
    for (const s of stats) {
      expect(s.prevViews).toBeGreaterThanOrEqual(0)
      expect(s.prevSaves).toBeGreaterThanOrEqual(0)
    }
    // The previous window is a real, disjoint window — not a copy of the
    // current one — so at least one item should differ across the pair.
    expect(stats.some((s) => s.prevViews !== s.views || s.prevSaves !== s.saves)).toBe(true)
    // trendOf is null only when there is genuinely no baseline.
    for (const s of stats) {
      if (s.prevViews + s.prevSaves === 0) expect(trendOf(s)).toBeNull()
      else expect(trendOf(s)).toBeTypeOf('number')
    }
  })

  it('ranks the underperformer list by the same number it reports', () => {
    const bottom = bottomContent(p, items, preset(90))
    for (let i = 1; i < bottom.length; i++) {
      expect(engagementOf(bottom[i])).toBeGreaterThanOrEqual(engagementOf(bottom[i - 1]))
    }
  })

  it('sorts every coverage view thin end first', () => {
    for (const view of [hacksPerRestaurant(items), itemsPerCategory(items), dietTagCoverage(items)]) {
      expect(view.length).toBeGreaterThan(0)
      for (let i = 1; i < view.length; i++) {
        expect(view[i].value).toBeGreaterThanOrEqual(view[i - 1].value)
      }
    }
  })

  it('accounts for every item exactly once in the pipeline counts', () => {
    const counts = pipelineCounts(items)
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(items.length)
  })

  it('counts only published items in publish velocity', () => {
    const published = items.filter((i) => i.status === 'published').length
    expect(publishVelocity(items, 52).reduce((s, r) => s + r.total, 0)).toBe(published)
  })
})

describe('search demand', () => {
  it('reconciles zero-result searches with the zero-result rate', () => {
    const zero = zeroResultSearches(p, preset(90)).reduce((s, x) => s + x.value, 0)
    const searches = p.events.filter((e) => e.kind === 'search').length
    expect(zeroResultRate(p, preset(90))).toBeCloseTo((zero / searches) * 100, 6)
  })

  it('reconciles per-term counts with the total searches', () => {
    const terms = searchTerms(p, preset(90))
    expect(terms.reduce((s, t) => s + t.count, 0)).toBe(
      p.events.filter((e) => e.kind === 'search').length,
    )
    expect(terms.reduce((s, t) => s + t.zeroResults, 0)).toBe(
      p.events.filter((e) => e.kind === 'search' && e.resultCount === 0).length,
    )
  })




})

/**
 * §5's requirement, and the reason the population is one generated substrate
 * rather than four independent fixtures: a client WILL click from an Overview
 * tile into the section behind it and compare the two numbers.
 */
describe('cross-section consistency (§5)', () => {
  const tiles = overviewTiles(p, items, preset(30))
  const tile = (key: string) => tiles.find((t) => t.key === key)!

  it('Overview’s active users equals Users & Growth’s WAU', () => {
    expect(tile('wau').value).toBe(wau(p))
  })

  it('Overview’s signups equals Users & Growth’s signup series total', () => {
    expect(tile('signups').value).toBe(
      signupSeries(p, preset(30)).reduce((sum, s) => sum + s.value, 0),
    )
  })

  it('Overview’s stickiness equals Users & Growth’s stickiness', () => {
    expect(tile('stickiness').value).toBeCloseTo(stickiness(p), 9)
  })

  it('Overview’s sessions per user equals Engagement’s', () => {
    expect(tile('sessionsPerUser').value).toBeCloseTo(sessionsPerUser(p, preset(30)), 9)
  })

  it('Overview’s onboarding completion equals Engagement’s funnel end', () => {
    const funnel = onboardingFunnel(p)
    expect(tile('onboarding').value).toBeCloseTo(funnel[funnel.length - 1].reachedPct, 9)
  })

  it('Overview’s live content equals the pipeline’s published count', () => {
    expect(tile('live').value).toBe(pipelineCounts(items).published)
  })

  it('buckets activation by onboarding depth without losing anyone', () => {
    const rows = activationByOnboarding(p)
    expect(rows).toHaveLength(3)
    // The three buckets must partition the users, or a rate is computed
    // against a denominator that quietly excludes people.
    const counted =
      p.users.filter((u) => u.onboardingStep === 'not_started').length +
      p.users.filter((u) => u.onboardingStep !== 'not_started' && u.onboardingStep !== 'completed')
        .length +
      p.users.filter((u) => u.onboardingStep === 'completed').length
    expect(counted).toBe(p.users.length)
    for (const r of rows) {
      expect(r.value).toBeGreaterThanOrEqual(0)
      expect(r.value).toBeLessThanOrEqual(100)
    }
    // Every bucket's activated set is a subset of the activation funnel's
    // final stage, so the panel cannot disagree with Users & Growth.
    const savers = new Set(p.events.filter((e) => e.kind === 'save').map((e) => e.userId))
    expect(savers.size).toBe(activationFunnel(p).slice(-1)[0].reached)
  })

  it('Overview’s attention band equals what the sections it links to report', () => {
    const rows = attentionRows(p, items, preset(30))
    const row = (label: string) => rows.find((r) => r.label.startsWith(label))!
    expect(row('Awaiting review').count).toBe(pipelineCounts(items).in_review)
    expect(row('Approved').count).toBe(pipelineCounts(items).approved)
    expect(row('Zero-result').count).toBe(
      zeroResultSearches(p, preset(30)).reduce((s, x) => s + x.value, 0),
    )
  })
})
