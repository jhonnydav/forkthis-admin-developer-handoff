import { render, screen, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { DesignSystem } from './DesignSystem'
import { NotFound } from './NotFound'
it('exposes both skins and functional validation and confirmation samples', async () => {
  const user = userEvent.setup()
  const { container } = render(<DesignSystem />)
  await user.click(screen.getByRole('radio', { name: 'Studio' }))
  expect(container.firstChild).toHaveAttribute('data-ui-skin', 'studio')
  await user.click(screen.getByRole('button', { name: 'Validate sample' }))
  const form = screen.getByLabelText('Sample dish name').closest('form')!
  expect(within(form).getByRole('alert')).toHaveTextContent('Enter a dish name')
  await user.type(screen.getByLabelText('Sample dish name'), 'Salmon bowl')
  await user.click(screen.getByRole('button', { name: 'Validate sample' }))
  expect(within(form).getByRole('status')).toHaveTextContent('The sample form is valid')
  await user.click(screen.getByRole('button', { name: 'Open sample confirmation' }))
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
it('gives unknown pages a useful route back to real content', () => {
  render(<MemoryRouter><NotFound /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Overview' })).toHaveAttribute('href', '/')
  expect(screen.getByRole('link', { name: 'Open catalogue' })).toHaveAttribute('href', '/content/recipes')
})
