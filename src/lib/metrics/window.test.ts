import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { LAST_DAY_WITH_SESSIONS, NOW_MS } from '@/lib/metrics/window'

/**
 * `window.ts` no longer imports the fixture — deriving the anchor from it
 * dragged ~670KB into the entry chunk, because the filter bar imports this
 * module and the eager content screens render the filter bar.
 *
 * The constant is only safe while it is still true. Regenerating the
 * population moves the last session day, and every window in the console is
 * measured back from it: if this drifts, nothing errors — the charts simply
 * describe the wrong days.
 */
describe('the "now" anchor', () => {
  it('matches the fixture\'s last day with sessions', () => {
    const latest = population.sessions.reduce((a, s) => (s.startedAt > a ? s.startedAt : a), '')
    expect(latest.slice(0, 10)).toBe(LAST_DAY_WITH_SESSIONS)
  })

  it('sits at the end of that day, so same-day events fall inside the window', () => {
    expect(new Date(NOW_MS).toISOString()).toBe(`${LAST_DAY_WITH_SESSIONS}T23:59:59.999Z`)
  })
})
