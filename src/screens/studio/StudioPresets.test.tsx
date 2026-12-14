import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { activeStudioPresets, studioPresetEdits } from '@/lib/studioPrompt'
import { StudioPresets } from './StudioPresets'

vi.mock('@/state/contentStore', () => ({ useContentItems: () => [] }))
vi.mock('@/state/studioReviews', () => ({
  useStudioReviews: () => ({
    'sample-dish': {
      flagged: true,
      flag: { categories: ['Wrong camera angle'], scope: 'preset', preset: 'Chipotle', notes: 'Too high', seed: 42 },
    },
  }),
}))
beforeEach(() => localStorage.clear())

const open = () => render(<MemoryRouter><StudioPresets /></MemoryRouter>)
it('loads the restaurant presets, saves their overrides and reads the flag queue', () => {
  open()
  const restaurant = screen.getByRole('combobox', { name: 'Restaurant' })
  expect(within(restaurant).getByRole('option', { name: 'Chipotle' })).toBeInTheDocument()
  expect(within(restaurant).getByRole('option', { name: 'In-N-Out Burger' })).toBeInTheDocument()
  expect(within(restaurant).getByRole('option', { name: 'Subway' })).toBeInTheDocument()
  fireEvent.change(restaurant, { target: { value: 'Chipotle' } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Packaging rule' }), { target: { value: 'Unmarked paper tray' } })
  fireEvent.change(screen.getByRole('textbox', { name: /additional exclusions/i }), { target: { value: 'spoons' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save preset rules' }))
  expect(screen.getByRole('status')).toHaveTextContent('Preset rules saved')
  expect(activeStudioPresets().find(p => p.name === 'Chipotle')?.packaging).toBe('Unmarked paper tray')
  expect(studioPresetEdits().global).toBe('spoons')
  expect(screen.getByText('Wrong camera angle')).toBeVisible()
  expect(screen.getByRole('link', { name: 'sample-dish' })).toHaveAttribute('href', '/studio/sample-dish')
})
it('rejects non-HTTPS references instead of writing them', () => {
  open()
  fireEvent.change(screen.getByRole('textbox', { name: /reference photos/i }), { target: { value: 'http://example.test/photo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save preset rules' }))
  expect(screen.getByRole('status')).toHaveTextContent('valid HTTPS')
  expect(studioPresetEdits()).toEqual({})
})
