import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Settings } from '@/screens/Settings'
import { AccountMenu } from '@/layout/TopBar'
import { ADMIN_PREFERENCES_KEY, addAdminAllergen, saveAdminDisplayName } from '@/state/adminPreferences'
import { getSettings, resetSettingsForTests } from '@/state/settingsStore'
import { setRole } from '@/state/session'

beforeEach(() => {
  localStorage.removeItem(ADMIN_PREFERENCES_KEY)
  window.dispatchEvent(new StorageEvent('storage', { key: ADMIN_PREFERENCES_KEY }))
  resetSettingsForTests()
  setRole('admin')
})
afterEach(() => vi.restoreAllMocks())

describe('Focused Admin Settings', () => {
  it('shows only the three requested sections, and denies non-admin access', () => {
    render(<Settings />)
    for (const name of ['Your profile', 'Password', 'Custom allergens']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument()
    }
    expect(screen.queryByText('Publishing rules')).not.toBeInTheDocument()
    act(() => setRole('editor'))
    expect(screen.getByText('Settings are admin-only')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(saveAdminDisplayName('admin', 'Invalid permission').ok).toBe(false)
  })

  it('validates and saves the display name; the header updates, and existing settings are untouched', async () => {
    const user = userEvent.setup()
    const oldSettings = getSettings()
    render(<MemoryRouter><AccountMenu /><Settings /></MemoryRouter>)
    const field = screen.getByRole('textbox', { name: 'Display name' })
    await user.clear(field)
    await user.type(field, '!')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    expect(screen.getByRole('alert')).toHaveTextContent('2–60 characters')
    await user.clear(field)
    await user.type(field, '  Selam  Tesfaye  ')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    expect(field).toHaveValue('Selam Tesfaye')
    expect(screen.getByText('Selam Tesfaye')).toBeInTheDocument()
    expect(screen.getByText('Name saved in this browser.')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(ADMIN_PREFERENCES_KEY) ?? '')).toEqual({ displayName: 'Selam Tesfaye', allergens: [] })
    expect(getSettings()).toBe(oldSettings)
  })

  it('checks missing and case-folded duplicate allergens, then adds and removes a persisted name', async () => {
    const user = userEvent.setup()
    render(<Settings />)
    const field = screen.getByRole('textbox', { name: 'Allergen name' })
    const add = screen.getByRole('button', { name: 'Add allergen' })
    await user.click(add)
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an allergen name.')
    await user.type(field, '  Lupin  ')
    await user.click(add)
    const list = screen.getByRole('list', { name: 'Custom allergen list' })
    expect(within(list).getByText('Lupin')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(ADMIN_PREFERENCES_KEY) ?? '').allergens).toEqual(['Lupin'])
    await user.type(field, 'LUPIN')
    await user.click(add)
    expect(screen.getByRole('alert')).toHaveTextContent('already on the list')
    await user.click(within(list).getByRole('button', { name: 'Remove Lupin' }))
    expect(screen.getByText('No custom allergens yet.')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(ADMIN_PREFERENCES_KEY) ?? '').allergens).toEqual([])
  })

  it('reacts to another tab writing settings while ignoring invalid saved values', () => {
    render(<Settings />)
    act(() => {
      localStorage.setItem(ADMIN_PREFERENCES_KEY, JSON.stringify({ displayName: 'Alex Rivera', allergens: ['Lupin', 'lupin', 16, '', '<fake>'] }))
      window.dispatchEvent(new StorageEvent('storage', { key: ADMIN_PREFERENCES_KEY }))
    })
    expect(screen.getByRole('textbox', { name: 'Display name' })).toHaveValue('Alex Rivera')
    expect(within(screen.getByRole('list', { name: 'Custom allergen list' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('does not claim a save or show unsaved entries when browser storage fails', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Blocked') })
    expect(addAdminAllergen('admin', 'Lupin')).toEqual({ ok: false, message: 'This browser couldn’t save the change. Check that local storage is available, then try again.' })
    blocked.mockRestore()
    render(<Settings />)
    expect(screen.getByText('No custom allergens yet.')).toBeInTheDocument()
  })

  it('validates a demo password interaction without storing or sending either field', async () => {
    const user = userEvent.setup()
    const writes = vi.spyOn(Storage.prototype, 'setItem')
    render(<Settings />)
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    const dialog = screen.getByRole('dialog', { name: 'Change password' })
    const form = within(dialog)
    expect(form.getByText(/Demo only/)).toBeInTheDocument()
    const submit = form.getByRole('button', { name: 'Test change' })
    await user.click(submit)
    expect(form.getByRole('alert')).toHaveTextContent('at least 12 characters')
    fireEvent.change(form.getByLabelText('New password'), { target: { value: 'Sample-password-123' } })
    fireEvent.change(form.getByLabelText('Confirm password'), { target: { value: 'Wrong-password-123' } })
    await user.click(submit)
    expect(form.getByRole('alert')).toHaveTextContent('don’t match')
    fireEvent.change(form.getByLabelText('Confirm password'), { target: { value: 'Sample-password-123' } })
    await user.click(submit)
    expect(screen.getByText('Demo check passed. No password was changed or saved.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(writes).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    expect(screen.getByLabelText('New password')).toHaveValue('')
    expect(screen.getByLabelText('Confirm password')).toHaveValue('')
  })
})
