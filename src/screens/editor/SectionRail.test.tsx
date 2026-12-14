import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SectionRail } from '@/screens/editor/SectionRail'
import { sectionsFor } from '@/screens/editor/sections'

const sections = sectionsFor('recipe')

function renderRail({ active = 'basics', missing = new Set(['title', 'time']), softCards = false } = {}) {
  const onChange = vi.fn()
  render(
    <SectionRail
      sections={sections}
      active={active}
      missing={missing}
      showDanger={false}
      softCards={softCards}
      onChange={onChange}
    />,
  )
  return onChange
}

describe('SectionRail guided steps', () => {
  it('marks the controlled active step', () => {
    renderRail({ active: 'nutrition' })
    expect(screen.getByRole('button', { name: /Nutrition/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByRole('button', { name: /Basics/ })).not.toHaveAttribute('aria-current')
  })

  it('reports step completion and missing fields', () => {
    renderRail()
    expect(screen.getByRole('button', { name: /Basics/ })).toHaveAccessibleName(/1 missing/)
    expect(screen.getByRole('button', { name: /Image/ })).toHaveAccessibleName(/complete/)
    expect(screen.getByRole('button', { name: /Nutrition/ })).toHaveAccessibleName(/complete/)
    expect(screen.getByRole('button', { name: /Recipe/ })).toHaveAccessibleName(/1 missing/)
  })

  it('pairs each step label with a visual icon and keeps its sequence visible', () => {
    renderRail()
    const basics = screen.getByRole('button', { name: /Basics/ })
    expect(basics.querySelector('svg')).not.toBeNull()
    expect(basics).toHaveTextContent('Step 1 · 1 to finish')
  })

  it('uses borderless soft-shadow step cards when requested', () => {
    renderRail({ softCards: true })
    expect(screen.getByRole('button', { name: /Basics/ })).toHaveClass('border-0', 'shadow-raised')
  })

  it('asks the editor to show the selected step', () => {
    const onChange = renderRail()
    fireEvent.click(screen.getByRole('button', { name: /Recipe/ }))
    expect(onChange).toHaveBeenCalledWith('recipe')
  })
})
