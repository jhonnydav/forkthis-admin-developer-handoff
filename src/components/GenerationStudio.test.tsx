import { beforeEach, describe, expect, it } from 'vitest'
import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { GenerationStudio } from '@/components/GenerationStudio'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetGenerationForTests } from '@/state/generationStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { initialContentItems } from '@/lib/hydrate'
import type { ContentItem } from '@/models/content'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem

const fileDrag = (file: File) => ({ dataTransfer: { types: ['Files'], files: [file] } })

beforeEach(() => {
  resetAssetsForTests()
  resetGenerationForTests()
  resetByteStoreForTests()
})

describe('GenerationStudio drag and drop', () => {
  it('opens the upload dialog with a file dropped anywhere on the studio', async () => {
    render(<GenerationStudio item={recipe} onAdopt={() => {}} onClose={() => {}} />)
    const studio = screen.getByRole('dialog', { name: /Image studio/ })
    const file = new File([new Uint8Array(10)], 'dropped.png', { type: 'image/png' })

    const over = createEvent.dragOver(studio, fileDrag(file))
    fireEvent(studio, over)
    expect(over.defaultPrevented).toBe(true)
    expect(screen.getByText('Drop to upload')).toBeInTheDocument()

    const drop = createEvent.drop(studio, fileDrag(file))
    fireEvent(studio, drop)
    expect(drop.defaultPrevented).toBe(true)
    expect(screen.queryByText('Drop to upload')).not.toBeInTheDocument()
    expect(await screen.findByRole('dialog', { name: 'Upload a photo' })).toBeInTheDocument()
  })
})
