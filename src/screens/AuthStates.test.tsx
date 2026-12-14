import { beforeEach, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { SignIn } from './SignIn'
import { getRole, signOut } from '@/state/session'
import { localWorkspaceAllowed } from '@/lib/handoffMode'

vi.mock('@/lib/handoffMode', () => ({ localWorkspaceAllowed: vi.fn() }))
beforeEach(signOut)

it('does not offer sign-in or a development workspace on a hosted build', () => {
  vi.mocked(localWorkspaceAllowed).mockReturnValue(false)
  render(<MemoryRouter><SignIn /></MemoryRouter>)
  expect(screen.getByText(/Sign-in is not configured/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument()
  expect(getRole()).toBeNull()
})

it('opens the local development workspace without pretending to verify credentials', async () => {
  vi.mocked(localWorkspaceAllowed).mockReturnValue(true)
  render(<MemoryRouter initialEntries={['/signin']}>
    <Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/content/recipes" element={<p>Recipe workspace</p>} />
    </Routes>
  </MemoryRouter>)
  await userEvent.click(screen.getByRole('button', { name: 'Open local workspace' }))
  expect(screen.getByText('Recipe workspace')).toBeInTheDocument()
  expect(getRole()).toBe('admin')
})
