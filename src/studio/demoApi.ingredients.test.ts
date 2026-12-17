import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

it('offers expanded demo lookup data without returning an unrelated food for unknown queries', async () => {
  vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'true')
  vi.resetModules()
  const { studioFetch } = await import('./demoApi')
  const search = async (query: string) => (await studioFetch(`/review-studio-api/api/usda/search?q=${encodeURIComponent(query)}`)).json()
  expect((await search('mushrooms')).foods).toEqual([
    expect.objectContaining({ name: 'White button mushrooms, raw' }),
    expect.objectContaining({ name: 'Cremini mushrooms, raw' }),
  ])
  expect((await search('tofu')).foods).toEqual([expect.objectContaining({ name: 'Firm tofu, plain', protein_g: 17.3 })])
  expect((await search('not-a-listed-ingredient')).foods).toEqual([])
})
