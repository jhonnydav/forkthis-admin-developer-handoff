import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QuickActions } from '@/layout/QuickActions'

describe('QuickActions', () => {
  it('links image generation straight to the studio', () => {
    render(
      <MemoryRouter>
        <QuickActions />
      </MemoryRouter>,
    )
    const list = screen.getByRole('region', { name: 'Quick actions' })
    const hrefs = Object.fromEntries(
      screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]),
    )
    expect(list).toBeInTheDocument()
    expect(hrefs['Generate images']).toBe('/content')
  })
})
