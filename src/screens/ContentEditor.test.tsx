import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ContentEditor } from '@/screens/ContentEditor'
import { resetAssetsForTests } from '@/state/assetStore'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetSettingsForTests } from '@/state/settingsStore'
import { resetByteStoreForTests } from '@/lib/assetBytes'
import { initialContentItems } from '@/lib/hydrate'
import { assetRef } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import { setRole } from '@/state/session'

/** `useBlocker` needs a data router, so this renders through one. */
function renderEditor(path = '/content/recipes/new') {
  const router = createMemoryRouter(
    [
      { path: '/content/:kind/new', element: <ContentEditor /> },
      { path: '/content/:kind/:id', element: <ContentEditor /> },
      { path: '/content/:kind', element: <p>List</p> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const checklist = () => screen.queryByRole('group', { name: 'Missing before publishing' })

beforeEach(() => {
  resetByteStoreForTests()
  resetAssetsForTests()
  resetContentStoreForTests()
  // Default policy: title, description, image, calories.
  resetSettingsForTests()
  setRole('admin')
})

describe('ContentEditor', () => {
  it('names a new item in the header', () => {
    renderEditor()
    const title = screen.getByRole('heading', { level: 1, name: 'New recipe' })
    expect(title).toHaveClass('font-medium')
    expect(title).not.toHaveClass('font-bold')
  })

  it('the header sticks to the top of the window', () => {
    renderEditor()
    const header = document.querySelector('[data-editor-header]')!
    expect(header).not.toBeNull()
    const classes = header.className.split(/\s+/)
    expect(classes).toContain('sticky')
    expect(classes).toContain('top-0')
    expect(classes).not.toContain('-top-6')
    // No ResizeObserver (jsdom): nothing is measured, so the CSS fallback
    // offset applies rather than a bogus "0px".
    expect((header.parentElement as HTMLElement).style.getPropertyValue('--editor-header-h')).toBe('')
  })

  it('counts what is left to publish, without flagging anything while drafting', () => {
    renderEditor()
    // 4 policy fields + time, ingredients, steps (difficulty defaults to Easy).
    expect(screen.getByRole('button', { name: '7 left to publish' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows one focused step at a time and keeps the live preview present', async () => {
    renderEditor()
    expect(screen.getByRole('navigation', { name: 'Recipe steps' })).toBeInTheDocument()
    expect(screen.getByText('Live preview')).toBeInTheDocument()
    expect(document.getElementById('section-basics')).toHaveClass('border-0', 'shadow-raised')
    expect(screen.getByRole('button', { name: /Basics/ })).toHaveClass('border-0', 'shadow-raised')
    expect(screen.getByLabelText('Title')).toBeInTheDocument()
    expect(screen.queryByLabelText('Calories')).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: /Nutrition/ }))
    expect(screen.queryByLabelText('Title')).toBeNull()
    expect(screen.getByLabelText('Calories')).toBeInTheDocument()
    expect(screen.getByText('Live preview')).toBeInTheDocument()
  })

  it('exposes the required marker to assistive tech', async () => {
    renderEditor()
    expect(screen.getByLabelText('Title')).toHaveAccessibleDescription(/Required to publish/)
    await userEvent.click(screen.getByRole('button', { name: /Nutrition/ }))
    expect(screen.getByLabelText('Calories')).toHaveAccessibleDescription(/Required to publish/)
    await userEvent.click(screen.getByRole('button', { name: /^Recipe/ }))
    expect(screen.getByRole('group', { name: 'Ingredients' })).toHaveAccessibleDescription(/Required to publish/)
  })

  it('moves forward and back through the guided steps', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: 'Next: Image' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Image' })).toBeInTheDocument()
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { level: 2, name: /Basics/ })).toBeInTheDocument()
  })

  it('a blocked submit shows the alert and marks missing fields until they are filled', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))

    expect(screen.getByRole('alert')).toHaveTextContent(/before submitting/)
    const title = screen.getByLabelText('Title')
    expect(title).toHaveAttribute('aria-invalid', 'true')
    expect(title).toHaveFocus() // the first missing field

    await userEvent.type(title, 'Lentil soup')
    expect(title).not.toHaveAttribute('aria-invalid')
    expect(screen.getByRole('button', { name: '6 left to publish' })).toBeInTheDocument()
    // Still flagged: nothing else was filled.
    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-invalid', 'true')
    // The counter stays visible beside the error.
    expect(screen.getByText('0 / 160')).toBeInTheDocument()
  })

  it('a successful save clears the blocked-action banner', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('the checklist lists missing fields and jumps to one', async () => {
    renderEditor()
    const pill = screen.getByRole('button', { name: '7 left to publish' })
    await userEvent.click(pill)
    expect(pill).toHaveAttribute('aria-expanded', 'true')
    const list = checklist()!
    expect(within(list).getByRole('button', { name: 'Description' })).toBeInTheDocument()

    await userEvent.click(within(list).getByRole('button', { name: 'Title' }))
    expect(screen.getByLabelText('Title')).toHaveFocus()
    expect(checklist()).toBeNull()
  })

  it('a readiness item opens and focuses its step', async () => {
    renderEditor()
    const readiness = screen.getByRole('region', { name: 'Ready to submit' })
    await userEvent.click(within(readiness).getByRole('button', { name: 'Calories' }))
    expect(screen.getByText('Step 3 of 4')).toBeInTheDocument()
    expect(screen.getByLabelText('Calories')).toHaveFocus()
    expect(screen.getByText('Live preview')).toBeInTheDocument()
  })

  it('Escape closes the checklist', async () => {
    renderEditor()
    await userEvent.click(screen.getByRole('button', { name: '7 left to publish' }))
    await userEvent.keyboard('{Escape}')
    expect(checklist()).toBeNull()
  })

  it('prefills the title from ?title= on a new item', () => {
    renderEditor('/content/hacks/new?title=Burrito%20bowl')
    expect(screen.getByRole('heading', { level: 1, name: 'Burrito bowl' })).toBeInTheDocument()
    expect(screen.getByLabelText('Title')).toHaveValue('Burrito bowl')
  })

  it('saving a new item moves it to its own URL and says so', async () => {
    const router = renderEditor()
    await userEvent.type(screen.getByLabelText('Title'), 'Soup')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    expect(router.state.location.pathname).toMatch(/^\/content\/recipes\/content_recipe_new_/)
    expect(await screen.findByText('Saved just now')).toBeInTheDocument()
  })

  it('the unsaved-changes dialog focuses Stay here, traps Tab, and Escape stays on the page', async () => {
    const router = renderEditor()
    await userEvent.type(screen.getByLabelText('Title'), 'Soup')
    await userEvent.click(screen.getByRole('link', { name: 'Back to Recipes' }))

    const dialog = await screen.findByRole('alertdialog')
    const stay = within(dialog).getByRole('button', { name: 'Stay here' })
    expect(stay).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(within(dialog).getByRole('button', { name: 'Save and leave' })).toHaveFocus()
    await userEvent.tab()
    expect(stay).toHaveFocus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/content/recipes/new')
    expect(screen.getByLabelText('Title')).toHaveValue('Soup')
  })

  it('does not offer a file path over an asset image', async () => {
    const recipe = initialContentItems().find((i) => i.kind === 'recipe')! as ContentItem & { kind: 'recipe' }
    resetContentStoreForTests([{ ...recipe, payload: { ...recipe.payload, image: assetRef('gen_1') } }])
    renderEditor(`/content/recipes/${recipe.id}`)
    const steps = screen.getByRole('navigation', { name: 'Recipe steps' })
    await userEvent.click(within(steps).getByRole('button', { name: /Image/ }))
    expect(screen.getByText('Remove')).toBeInTheDocument()
    expect(screen.queryByText('Use a file path instead')).toBeNull()
  })
})
