import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AssetPicker } from '@/components/AssetPicker'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import type { Asset } from '@/models/asset'

const asset = (id: string, alt: string, tags: string[], over: Partial<Asset> = {}): Asset => ({
  id,
  state: 'library',
  alt,
  mime: 'image/png',
  width: 1600,
  height: 1200,
  bytes: 200,
  imageSource: { kind: 'generated', prompt: 'p', template: 'recipe', model: 'mock', seed: 1 },
  tags,
  createdAt: '2026-09-14T00:00:00.000Z',
  createdBy: 'admin.user',
  ...over,
})

beforeEach(() => {
  resetContentStoreForTests()
  resetByteStoreForTests()
})

describe('AssetPicker', () => {
  it('"same kind" keeps assets tagged for this kind and untagged uploads, but not other kinds', () => {
    resetAssetsForTests([
      asset('a_recipe', 'A recipe bowl', ['recipe', 'lunch']),
      asset('a_restaurant', 'A restaurant interior', ['restaurant', 'Mexican']),
      asset('a_upload', 'An uploaded photo', [], {
        imageSource: { kind: 'uploaded', filename: 'u.png', rightsConfirmedBy: 'admin', rightsConfirmedAt: 'x' },
      }),
    ])
    render(<AssetPicker kind="recipe" onPick={() => {}} onClose={() => {}} />)
    // The tile caption is synchronous; AppImage resolves its bytes later.
    expect(screen.getByText('A recipe bowl')).toBeInTheDocument()
    expect(screen.getByText('An uploaded photo')).toBeInTheDocument()
    expect(screen.queryByText('A restaurant interior')).not.toBeInTheDocument()
  })
})
