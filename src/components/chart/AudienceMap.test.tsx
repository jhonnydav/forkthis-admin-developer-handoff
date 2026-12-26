import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AudienceMap } from './AudienceMap'

vi.mock('@/components/chart/GeoMap', () => ({
  GeoMap: () => <div aria-label="Interactive audience map" />,
}))

const countries = [
  { label: 'US', country: 'US', value: 7, latitude: 39.8, longitude: -98.6 },
  { label: 'Canada', country: 'Canada', value: 3, latitude: 56.1, longitude: -106.3 },
]

const cities = [
  { label: 'New York', country: 'US', value: 5, latitude: 40.71, longitude: -74.01 },
  { label: 'Toronto', country: 'Canada', value: 3, latitude: 43.65, longitude: -79.38 },
  { label: 'Chicago', country: 'US', value: 2, latitude: 41.88, longitude: -87.63 },
]

describe('AudienceMap', () => {
  it('switches between country and city metrics and exposes selectable details', async () => {
    const user = userEvent.setup()
    const { container } = render(<AudienceMap countries={countries} cities={cities} />)

    expect(screen.getByRole('list', { name: 'Countries ranked by active people' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Cities' }))

    const cityList = screen.getByRole('list', { name: 'Cities ranked by active people' })
    expect(within(cityList).getByText('New York')).toBeInTheDocument()
    await user.click(within(cityList).getByText('Toronto').closest('button')!)

    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent('Toronto')
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent('3 active people')
  })
  it('drills from country to a city with the exact selected count, and clears stale selection when filtered', async () => {
    const user=userEvent.setup()
    const {rerender}=render(<AudienceMap countries={countries} cities={cities}/>)
    const selected=screen.getByRole('list',{name:'Cities in US'})
    await user.click(within(selected).getByRole('button',{name:/Chicago/}))
    expect(screen.getByRole('radio',{name:'Cities'})).toHaveAttribute('aria-checked','true')
    expect(screen.getByText('US · Sample city')).toBeInTheDocument()
    expect(screen.getByRole('button',{name:/Chicago.*2/})).toHaveAttribute('aria-pressed','true')
    rerender(<AudienceMap countries={countries.slice(1)} cities={cities.slice(1,2)}/>)
    expect(screen.getByRole('button',{name:/Toronto/})).toHaveAttribute('aria-pressed','true')
    expect(screen.queryByRole('button',{name:/Chicago/})).toBeNull()
  })

})
