import { beforeEach, describe, expect, it } from 'vitest'
import { getAssets, resetAssetsForTests, setAssetAlt } from '@/state/assetStore'
import type { Asset } from '@/models/asset'

const asset = (over: Partial<Asset> = {}): Asset => ({
  id: 'a1',
  state: 'library',
  alt: 'old',
  mime: 'image/png',
  width: 1,
  height: 1,
  bytes: 1,
  imageSource: { kind: 'photograph' },
  tags: [],
  createdAt: '2026-09-01T00:00:00.000Z',
  createdBy: 'admin',
  ...over,
})

beforeEach(() => resetAssetsForTests([asset(), asset({ id: 'v1', state: 'provisional' })]))

describe('setAssetAlt', () => {
  it('trims and saves, visible through getAssets', () => {
    const before = getAssets()
    setAssetAlt('a1', '  A bowl of soup  ')
    expect(getAssets()).not.toBe(before)
    expect(getAssets().find((a) => a.id === 'a1')!.alt).toBe('A bowl of soup')
  })

  it('refuses empty alt text', () => {
    expect(() => setAssetAlt('a1', '   ')).toThrow('Alt text is required.')
    expect(getAssets().find((a) => a.id === 'a1')!.alt).toBe('old')
  })

  it('refuses provisional and unknown assets', () => {
    expect(() => setAssetAlt('v1', 'x')).toThrow()
    expect(() => setAssetAlt('nope', 'x')).toThrow()
    expect(getAssets().find((a) => a.id === 'v1')!.alt).toBe('old')
  })
})
