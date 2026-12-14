import { describe, expect, it } from 'vitest'
import { initialContentItems } from '@/lib/hydrate'
import { imageProduction } from './imageProduction'
import type { Asset } from '@/models/asset'

const source = initialContentItems().find(item => item.kind === 'recipe')!
const dish = { ...source, payload: { ...source.payload, image: 'asset:current' } }
const photo = { id: 'current', state: 'library', imageSource: { kind: 'uploaded' } } as Asset

describe('image production readiness', () => {
  it('requires approval of the exact attached image', () => {
    expect(imageProduction(dish, [photo], { approvedAssetId: 'older' }).stage).toBe('review')
    expect(imageProduction(dish, [photo], { approvedAssetId: 'current' }).signedOff).toBe(true)
  })
  it('never counts a missing or simulated asset as real coverage or sign-off', () => {
    expect(imageProduction(dish, [], { approvedAssetId: 'current' })).toMatchObject({ stage: 'missing', signedOff: false })
    const mock = { ...photo, imageSource: { kind: 'generated', model: 'mock' } } as Asset
    expect(imageProduction(dish, [mock], { approvedAssetId: 'current' })).toMatchObject({ gap: 'simulated', signedOff: false })
  })
  it('keeps unresolved flags ahead of a previous approval', () => {
    expect(imageProduction(dish, [photo], { approvedAssetId: 'current', flagged: true })).toMatchObject({ stage: 'flagged', signedOff: false })
  })
})
