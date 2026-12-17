import { render, screen, fireEvent } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RouterProvider } from 'react-router-dom'
import { signOut } from '@/state/session'

it('opens the actual protected Support route after local sign-in', async () => {
  signOut()
  window.history.replaceState(null, '', '/support')
  const {router} = await import('@/router')
  render(<RouterProvider router={router}/>)
  fireEvent.click(await screen.findByRole('button', {name:'Open local workspace'}, {timeout:5000}))
  expect(await screen.findByRole('link',{name:'Support'}, {timeout:5000})).toHaveAttribute('href','/support')
  fireEvent.click(await screen.findByRole('button',{name:'Report an issue'}, {timeout:5000}))
  expect(screen.getByRole('heading',{name:'Report an issue'})).toBeInTheDocument()
}, 60000)
