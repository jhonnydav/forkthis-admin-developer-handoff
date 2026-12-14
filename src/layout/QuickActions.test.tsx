import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QuickActions } from '@/layout/QuickActions'

describe('QuickActions', () => {
  it('keeps the repeat jobs one click away as plain links', () => {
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
    expect(hrefs['Generate images']).toBe('/images/generate')
    expect(hrefs['Upload an image']).toBe('/media')
    expect(hrefs['Bulk import']).toBe('/content/import')
    expect(hrefs['Add a restaurant']).toBe('/content/restaurants/new')
  })
})
