import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AdminShell } from '@/layout/AdminShell'
import { resetContentStoreForTests } from '@/state/contentStore'
import { setRole } from '@/state/session'

beforeEach(() => {
  resetContentStoreForTests()
  setRole('admin')
})

describe('AdminShell', () => {
  it('lets the window scroll, so sticky headers inside screens engage', () => {
    // An `overflow-y-auto` <main> with no fixed height becomes every sticky
    // element's scroll container while the window does the scrolling — so
    // nothing inside a screen ever sticks.
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AdminShell />}>
            <Route path="/" element={<p>Home</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    const main = container.querySelector('main')!
    expect(main).not.toBeNull()
    expect(main.className).not.toMatch(/overflow-(y-)?(auto|scroll|hidden)/)
  })

  const renderShell = () =>
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<AdminShell />}>
            <Route path="/" element={<p>Home</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

  it('shows the Settings link to an admin, under Manage', () => {
    renderShell()
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('has one view: no "Viewing as" role switch in the sidebar', () => {
    renderShell()
    expect(screen.queryByText('Viewing as')).toBeNull()
    expect(screen.queryByRole('radiogroup', { name: 'Viewing as' })).toBeNull()
  })

  it('puts one Create content link on the rail without duplicating quick-add cards', () => {
    renderShell()
    expect(screen.getByRole('link', { name: 'Create content' })).toHaveAttribute('href', '/content?create=1')
    expect(screen.queryByRole('region', { name: 'Quick actions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Generate images' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Content' })).toHaveAttribute('href', '/content')
    expect(screen.queryByRole('link', { name: 'Image queue' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Design system' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'New recipe' })).toBeNull()
  })

  it('groups Feedback under Analyse with the other analytics destinations', () => {
    renderShell()
    const analyse = screen.getByText('Analyse').parentElement!
    const links = Array.from(analyse.querySelectorAll('a')).map((link) => ({
      label: link.textContent?.trim(),
      href: link.getAttribute('href'),
    }))
    expect(links).toEqual([
      { label: 'Overview', href: '/' },
      { label: 'People', href: '/users' },
      { label: 'Content analytics', href: '/performance' },
      { label: 'Feedback', href: '/feedback' },
    ])
  })

  it('toggles the collapsed rail without losing named destinations', () => {
    renderShell()
    const sidebar = screen.getByRole('complementary', { name: 'Admin navigation' })
    const collapse = within(sidebar).getByRole('button', { name: 'Collapse navigation' })
    expect(collapse.parentElement?.querySelector('a[aria-label="ForkThis home"]')).not.toBeNull()
    fireEvent.click(collapse)
    expect(sidebar).toHaveAttribute('data-collapsed', 'true')
    expect(within(sidebar).getByRole('link', { name: 'Feedback' })).toHaveAttribute('href', '/feedback')
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Expand navigation' }))
    expect(sidebar).not.toHaveAttribute('data-collapsed')
  })

  it('preserves named compact navigation in the creator', async () => {
    render(<MemoryRouter initialEntries={['/content?create=1']}><Routes><Route element={<AdminShell />}><Route path="/content" element={<div data-focused-creator="true">Creator</div>} /></Route></Routes></MemoryRouter>)
    const sidebar = screen.getByRole('complementary', { name: 'Admin navigation' })
    expect(await within(sidebar).findByRole('button', { name: 'Expand navigation' })).toBeInTheDocument()
    expect(sidebar).toHaveAttribute('data-collapsed', 'true')
    expect(within(sidebar).getByRole('link', {name:'Content'})).toBeInTheDocument()
    expect(within(sidebar).getByRole('link', {name:'Feedback'})).toBeInTheDocument()
  })

  it('hides the Settings link from an editor', () => {
    setRole('editor')
    renderShell()
    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Content' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Review\s*\d*$/ })).not.toBeInTheDocument()
  })

  it("marks the active nav item the way the web app's rail does: dark-orange label, no plate or bar", () => {
    renderShell()
    const active = screen.getAllByRole('link').find((a) => a.getAttribute('aria-current') === 'page')!
    expect(active).toBeDefined()
    expect(active.className).toContain('text-accent-ink')
    expect(active.className).not.toMatch(/before:|after:|border-l|bg-selected|bg-primary/)
  })
})
