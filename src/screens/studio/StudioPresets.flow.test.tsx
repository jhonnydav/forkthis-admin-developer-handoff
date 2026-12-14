import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { markStudioReview } from '@/state/studioReviews'
import { StudioPresets } from './StudioPresets'

it('resolves and reopens an issue without losing its captured generation metadata', async () => {
  const user = userEvent.setup()
  markStudioReview('resolution-test', {
    flagged: true,
    flag: { categories: ['Wrong camera angle'], scope: 'global', notes: 'Use the side profile', prompt: 'Locked camera prompt', seed: 1729, packaging: 'Plain white wrap' },
  })
  render(<MemoryRouter><StudioPresets /></MemoryRouter>)
  const flags = within(screen.getByRole('region', { name: 'Recurring issues' }))
  await user.click(flags.getByRole('button', { name: 'Resolve issue' }))
  expect(flags.queryByText('resolution-test')).not.toBeInTheDocument()
  await user.click(flags.getByRole('button', { name: 'Resolved' }))
  expect(flags.getByText(/Seed 1729/)).toBeVisible()
  expect(flags.getByText('Use the side profile')).toBeVisible()
  await user.click(flags.getByRole('button', { name: 'Reopen issue' }))
  await user.click(flags.getByRole('button', { name: 'Open 1' }))
  expect(flags.getByText('Wrong camera angle')).toBeVisible()
})
