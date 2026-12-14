import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { NotificationCentre } from './NotificationCentre'
import { initialContentItems } from '@/lib/hydrate'
import { resetContentStoreForTests } from '@/state/contentStore'
import { resetNotificationReadsForTests } from '@/state/notificationReads'
import { setRole } from '@/state/session'

const recipe = initialContentItems().find((i) => i.kind === 'recipe')!
const mount = () => render(<MemoryRouter><NotificationCentre /></MemoryRouter>)

beforeEach(() => {
  resetNotificationReadsForTests()
  setRole('admin')
  resetContentStoreForTests([
    { ...recipe, id: 'waiting', status: 'in_review', payload: { ...recipe.payload, title: 'Waiting dish' } },
    { ...recipe, id: 'returned', status: 'draft', rejectionReason: 'Photo is blurry', payload: { ...recipe.payload, title: 'Returned dish' } },
  ])
})

describe('NotificationCentre', () => {
  it('counts unread work, links to where it is cleared, and remembers read marks', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(screen.getByRole('button', { name: 'Notifications, 2 unread' }))
    expect(screen.getByRole('link', { name: 'Review' })).toHaveAttribute('href', '/review/waiting')
    expect(screen.getByText('Photo is blurry')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(screen.getByText("You're up to date")).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'All (2)' }))
    const list = screen.getByRole('dialog', { name: 'Notifications' })
    await user.click(within(list).getAllByRole('button', { name: 'Mark unread' })[0])
    expect(screen.getByRole('radio', { name: 'Unread (1)' })).toBeInTheDocument()
  })
})
