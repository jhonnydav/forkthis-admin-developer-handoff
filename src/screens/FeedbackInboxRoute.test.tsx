import { render, screen, fireEvent } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RouterProvider } from 'react-router-dom'
import { signOut } from '@/state/session'

it('opens the protected sample Feedback route after local sign-in', async () => {
  signOut()
  window.history.replaceState(null, '', '/feedback')
  const { router } = await import('@/router')
  render(<RouterProvider router={router} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Open local workspace' }, { timeout: 5000 }))
  expect(await screen.findByRole('link', { name: 'Feedback' }, { timeout: 5000 })).toHaveAttribute('href', '/feedback')
  expect(await screen.findByRole('heading', { name: 'Feedback', level: 1 }, { timeout: 5000 })).toBeInTheDocument()
  expect(screen.getByText('Demonstration feedback only; live inbox not connected.')).toBeInTheDocument()
}, 60000)
