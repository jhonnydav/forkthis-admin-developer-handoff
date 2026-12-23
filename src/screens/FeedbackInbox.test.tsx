import { render, screen, within, fireEvent } from '@testing-library/react'
import { expect, it } from 'vitest'
import { FeedbackInbox } from './FeedbackInbox'

it('labels metrics and messages as samples, not live submissions', () => {
  render(<FeedbackInbox />)
  expect(screen.getByRole('heading', { name: 'Feedback', level: 1 })).toBeInTheDocument()
  expect(screen.getByText('Sample feedback · live inbox not connected')).toBeInTheDocument()
  expect(screen.getByText('12 of 12 examples')).toBeInTheDocument()
  const metrics = screen.getByRole('region', { name: 'Sample feedback metrics' })
  expect(within(metrics).getByText('12')).toBeInTheDocument()
  expect(within(metrics).getByText('5')).toBeInTheDocument()
  expect(within(metrics).getByText('4')).toBeInTheDocument()
  expect(within(metrics).getByText('3')).toBeInTheDocument()
  expect(screen.getByText(/is unverified; no messages are sent/)).toBeInTheDocument()
})

it('filters by category/platform/status and shows a recoverable empty state', () => {
  render(<FeedbackInbox />)
  fireEvent.change(screen.getByLabelText('Category filter'), { target: { value: 'Problem' } })
  fireEvent.change(screen.getByLabelText('Platform filter'), { target: { value: 'Web' } })
  fireEvent.change(screen.getByLabelText('Status filter'), { target: { value: 'New' } })
  expect(screen.getByText('1 of 12 examples')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Search loses my filter selection' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Search feedback'), { target: { value: 'does not exist' } })
  expect(screen.getByRole('heading', { name: 'No matching examples' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByText('12 of 12 examples')).toBeInTheDocument()
})

it('opens details and updates only local sample status and counts, then resets', () => {
  render(<FeedbackInbox />)
  const inbox = screen.getByRole('list', { name: 'Sample feedback list' })
  fireEvent.click(within(inbox).getByRole('button', { name: /Search loses my filter selection/ }))
  const detail = screen.getByRole('region', { name: 'Sample feedback detail' })
  expect(within(detail).getByRole('heading', { name: 'Search loses my filter selection' })).toBeInTheDocument()
  fireEvent.click(within(detail).getByRole('button', { name: 'Resolved' }))
  expect(within(detail).getByRole('button', { name: 'Resolved' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(detail).getByText(/Sample SAMPLE-011 changed to Resolved.*only in this view/)).toBeInTheDocument()
  const metrics = screen.getByRole('region', { name: 'Sample feedback metrics' })
  expect(within(metrics).getAllByText('4')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: 'Reset sample view' }))
  expect(within(metrics).getByText('5')).toBeInTheDocument()
  expect(within(metrics).getByText('3')).toBeInTheDocument()
  expect(within(detail).getByRole('heading', { name: 'Filter settings are hard to find' })).toBeInTheDocument()
})
