import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { blankItemFor } from '@/lib/blankItem'
import { getContentItems, resetContentStoreForTests } from '@/state/contentStore'
import { resetAssetsForTests } from '@/state/assetStore'
import { SimpleStudio } from './SimpleStudio'

const blank = blankItemFor('recipe', 'admin.user')
if (blank.kind !== 'recipe') throw new Error('Expected recipe')
const source = { ...blank, id: 'example-photo', payload: { ...blank.payload, title: 'Lentil soup', image: '/img/food-cards-v2/11-red-lentil-soup' } }
const draft = { ...blank, id: 'new-recipe', payload: { ...blank.payload, title: 'Lentil bowl', image: '' } }

function mount() {
  render(<MemoryRouter initialEntries={['/studio/new-recipe']}><Routes><Route path="/studio/:dishId" element={<SimpleStudio />} /></Routes></MemoryRouter>)
}

beforeEach(() => { resetAssetsForTests(); resetContentStoreForTests([draft, source]) })

describe('simple image workspace', () => {
  it('attaches a deliberately selected example to the draft', async () => {
    const user = userEvent.setup()
    mount()
    expect(screen.queryByRole('button', { name: 'Use selected photo' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Browse library photos' }))
    await user.click(screen.getByRole('button', { name: 'Lentil soup' }))
    await user.click(screen.getByRole('button', { name: 'Use selected photo' }))
    expect(getContentItems().find(item => item.id === draft.id)?.payload.image).toBe(source.payload.image)
    expect(screen.getByText(/still needs review/i)).toBeVisible()
  })

  it('does not offer image replacement for an item that is already published', () => {
    resetContentStoreForTests([{ ...draft, status: 'published' }, source])
    mount()
    expect(screen.getByText('This item is published')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Lentil soup' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Open content editor' })).toBeVisible()
  })
})
