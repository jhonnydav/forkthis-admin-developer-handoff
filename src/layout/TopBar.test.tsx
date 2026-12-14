import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { TopBar } from '@/layout/TopBar'
import { resetContentStoreForTests } from '@/state/contentStore'
import { getRole, setRole } from '@/state/session'
import { initialContentItems } from '@/lib/hydrate'
import { titleFor } from '@/lib/contentDisplay'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')!

function renderBar() {
  const router = createMemoryRouter(
    [{ path: '*', element: <TopBar /> }],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  resetContentStoreForTests()
  setRole('admin')
})

describe('TopBar', () => {
  it('finds an item by title and opens its editor', async () => {
    const router = renderBar()
    const box = screen.getByRole('combobox', { name: /Find a recipe/ })
    await userEvent.type(box, titleFor(recipe).slice(0, 5))
    const option = await screen.findByRole('option', { name: new RegExp(titleFor(recipe)) })
    expect(option).toBeInTheDocument()
    await userEvent.keyboard('{Enter}')
    expect(router.state.location.pathname).toMatch(/^\/content\/recipes\//)
  })

  it('says when nothing matches', async () => {
    renderBar()
    await userEvent.type(screen.getByRole('combobox'), 'zzzzzz')
    expect(await screen.findByText(/Nothing matches/)).toBeInTheDocument()
  })

  it('keeps sign-out in the account menu', async () => {
    renderBar()
    await userEvent.click(screen.getByRole('button', { name: /Alex Morgan/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(getRole()).toBeNull()
  })
})
