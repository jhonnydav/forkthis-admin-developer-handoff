import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ImageShortcut, ReadinessPanel, StartStrip } from '@/screens/editor/EditorAside'
import { initialContentItems } from '@/lib/hydrate'
import { titleFor } from '@/lib/contentDisplay'

const items = initialContentItems()
const recipes = items.filter((i) => i.kind === 'recipe')

describe('ReadinessPanel', () => {
  it('says how many are done and lets you jump to each missing field', async () => {
    const onJump = vi.fn()
    render(
      <ReadinessPanel
        total={8}
        missing={[
          { key: 'title', label: 'Title' },
          { key: 'image', label: 'Image' },
        ]}
        onJump={onJump}
      />,
    )
    expect(screen.getByRole('meter', { name: 'Fields ready' })).toHaveAttribute('aria-valuenow', '6')
    expect(screen.getByText('2 left before it can be published')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Image' }))
    expect(onJump).toHaveBeenCalledWith('image')
  })

  it('says so when nothing is missing', () => {
    render(<ReadinessPanel total={8} missing={[]} onJump={() => {}} />)
    expect(screen.getByText('Ready to submit')).toBeInTheDocument()
  })
})

describe('StartStrip', () => {
  it('copies an existing item of the same kind', async () => {
    const onCopy = vi.fn()
    render(
      <MemoryRouter>
        <StartStrip kind="recipe" items={items} onCopy={onCopy} />
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: /Copy an existing recipe/ }))
    await userEvent.click(screen.getByRole('button', { name: titleFor(recipes[0]) }))
    expect(onCopy).toHaveBeenCalledWith(recipes[0])
  })

  it('offers the Studio as another way in', () => {
    render(
      <MemoryRouter>
        <StartStrip kind="recipe" items={items} onCopy={() => {}} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /Make the picture first/ })).toHaveAttribute('href', '/studio/freeform')
  })
})

describe('ImageShortcut', () => {
  it('is disabled until there is a saved item to point the Studio at', () => {
    render(
      <MemoryRouter>
        <ImageShortcut item={recipes[0]} isNew />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: 'Open the Studio' })).toBeDisabled()
  })

  it('links to the Studio with the item chosen', () => {
    render(
      <MemoryRouter>
        <ImageShortcut item={recipes[0]} isNew={false} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Open the Studio' })).toHaveAttribute(
      'href',
      `/studio/${encodeURIComponent(recipes[0].id)}`,
    )
  })
})
