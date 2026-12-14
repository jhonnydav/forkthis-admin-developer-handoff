import { act } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { Settings } from '@/screens/Settings'
import { resetContentStoreForTests } from '@/state/contentStore'
import { DEFAULT_SETTINGS, getSettings, resetSettingsForTests } from '@/state/settingsStore'
import { setRole } from '@/state/session'

/** `useBlocker` needs a data router, so this renders through one. */
function renderSettings() {
  const router = createMemoryRouter(
    [
      { path: '/settings', element: <Settings /> },
      { path: '/', element: <p>Home</p> },
    ],
    { initialEntries: ['/settings'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const saveButton = () => screen.getByRole('button', { name: 'Save' })
const protein = () => screen.getByRole('checkbox', { name: 'Protein' })

beforeEach(() => {
  resetContentStoreForTests()
  resetSettingsForTests()
  setRole('admin')
})

describe('Settings', () => {
  it('shows an admin the three sections, saved and with nothing to save', () => {
    renderSettings()
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    for (const name of ['Publishing rules', 'New content', 'Images']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    expect(screen.getByText('Not set up yet')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Always required for Fast hack' })).getByText('Pro tip')).toBeInTheDocument()
  })

  it('shows an editor that settings are admin-only, with no form', () => {
    setRole('editor')
    renderSettings()
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('Settings are admin-only')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('toggling a rule marks unsaved changes and shows its impact; Discard restores it', async () => {
    renderSettings()
    expect(screen.queryByRole('status')).toBeNull()
    await userEvent.click(protein())
    expect(protein()).toBeChecked()
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/affected|would be|fewer/)

    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(protein()).not.toBeChecked()
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(getSettings().requiredForPublish).toEqual(DEFAULT_SETTINGS.requiredForPublish)
  })

  it('Save stores the rules in canonical order and says so', async () => {
    renderSettings()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Category' }))
    await userEvent.click(protein())
    await userEvent.click(saveButton())
    expect(getSettings().requiredForPublish).toEqual(['title', 'description', 'image', 'calories', 'protein', 'category'])
    expect(screen.getByText('Saved just now')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
  })

  it('saves the default category, touching only the edited keys', async () => {
    renderSettings()
    const radio = screen.getByRole('radio', { name: 'Breakfast' })
    await userEvent.click(radio)
    expect(radio).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(saveButton())
    const { defaultCategory, ...rest } = getSettings()
    const { defaultCategory: _before, ...restBefore } = DEFAULT_SETTINGS
    expect(defaultCategory).toBe('breakfast')
    expect(rest).toEqual(restBefore)
  })

  it('a whitespace-only house style change is not a change; Save trims', async () => {
    renderSettings()
    const box = screen.getByRole('textbox', { name: 'Image house style' })
    await userEvent.type(box, '   ')
    expect(box).toHaveValue(`${DEFAULT_SETTINGS.imageHouseStyle}   `)
    expect(screen.queryByText('Unsaved changes')).toBeNull()
    expect(saveButton()).toBeDisabled()

    await userEvent.clear(box)
    await userEvent.type(box, '  Close up, daylight.  ')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    await userEvent.click(saveButton())
    expect(getSettings().imageHouseStyle).toBe('Close up, daylight.')
  })

  it('lists an unknown stored rule; Remove then Save drops it', async () => {
    resetSettingsForTests({ ...DEFAULT_SETTINGS, requiredForPublish: ['title', 'bogus_field'] })
    renderSettings()
    expect(screen.getByText('bogus_field')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove bogus_field' }))
    expect(screen.queryByText('bogus_field')).toBeNull()
    await userEvent.click(saveButton())
    expect(getSettings().requiredForPublish).toEqual(['title'])
  })

  it('keeps an unknown stored rule through an unrelated save', async () => {
    resetSettingsForTests({ ...DEFAULT_SETTINGS, requiredForPublish: ['bogus_field', 'title'] })
    renderSettings()
    await userEvent.click(protein())
    await userEvent.click(saveButton())
    expect(getSettings().requiredForPublish).toEqual(['title', 'protein', 'bogus_field'])
  })

  it('leaving while dirty asks first: Stay stays, Discard proceeds', async () => {
    const router = renderSettings()
    await userEvent.click(protein())

    await act(() => router.navigate('/'))
    const dialog = await screen.findByRole('alertdialog', { name: 'Save changes to settings?' })
    expect(within(dialog).getByRole('button', { name: 'Stay here' })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Stay here' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/settings')
    expect(protein()).toBeChecked()

    await act(() => router.navigate('/'))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Discard changes' }))
    expect(router.state.location.pathname).toBe('/')
    expect(getSettings().requiredForPublish).toEqual(DEFAULT_SETTINGS.requiredForPublish)
  })

  it('leaving after Save does not ask', async () => {
    const router = renderSettings()
    await userEvent.click(protein())
    await userEvent.click(saveButton())
    await act(() => router.navigate('/'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/')
  })

  it('does not hold navigation once the role switches to editor', async () => {
    const router = renderSettings()
    await userEvent.click(protein())
    // The form is gone for an editor, so nothing on screen could be saved.
    act(() => setRole('editor'))
    await act(() => router.navigate('/'))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/')
  })

  it('Cmd/Ctrl+S saves', async () => {
    renderSettings()
    await userEvent.click(protein())
    await userEvent.keyboard('{Meta>}s{/Meta}')
    expect(getSettings().requiredForPublish).toContain('protein')
    expect(screen.getByText('Saved just now')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Fat' }))
    await userEvent.keyboard('{Control>}s{/Control}')
    expect(getSettings().requiredForPublish).toContain('fat')
  })

  it('a refusal from the store shows in the banner and keeps the edit', async () => {
    renderSettings()
    await userEvent.click(protein())
    // The role changes under an open, dirty page (sidebar "Viewing as").
    act(() => setRole('editor'))
    await userEvent.keyboard('{Control>}s{/Control}')
    expect(screen.getByRole('alert')).toHaveTextContent('Only an admin can change settings')
    expect(getSettings().requiredForPublish).not.toContain('protein')
  })
})
