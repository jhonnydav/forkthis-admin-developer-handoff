import { afterEach, describe, expect, it, vi } from 'vitest'
import { hostedReviewAllowed } from './handoffMode'
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
describe('explicit hosted synthetic review boundary', () => {
  it('only enables the exact HTTPS review alias with both flags', () => {
    vi.stubEnv('VITE_FORKTHIS_HOSTED_REVIEW', 'true')
    vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'true')
    vi.stubGlobal('location', { origin:'https://forkthis-admin-review.vercel.app', hostname:'forkthis-admin-review.vercel.app' })
    expect(hostedReviewAllowed()).toBe(true)
    vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'false')
    expect(hostedReviewAllowed()).toBe(false)
    vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'true')
    for (const origin of ['https://www.forkthisapp.com', 'https://app-admin-five-blue.vercel.app', 'http://forkthis-admin-review.vercel.app', 'https://forkthis-admin-review.vercel.app.attacker.invalid']) {
      vi.stubGlobal('location', {origin})
      expect(hostedReviewAllowed()).toBe(false)
    }
  })
})
