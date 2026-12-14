import { describe, expect, it } from 'vitest'
import { population } from '@/data/population'
import { activeBreakdown } from '@/lib/metrics/traffic'
import {
  activeCityLocations,
  countryLocationSlices,
  locationForUser,
} from '@/lib/metrics/locations'
import { preset } from '@/lib/metrics/window'

describe('active audience locations', () => {
  it('keeps city totals aligned with active people in the selected window', () => {
    const range = preset(30)
    const audience = activeBreakdown(population, range)
    const cities = activeCityLocations(population, range)

    expect(cities.reduce((sum, city) => sum + city.value, 0)).toBe(audience.active)
    expect(cities.every((city) => Number.isFinite(city.latitude) && Number.isFinite(city.longitude))).toBe(true)
  })

  it('adds map coordinates without changing country totals or order', () => {
    const countries = activeBreakdown(population, preset(30)).countries
    const locations = countryLocationSlices(countries)

    expect(locations.map((location) => location.label)).toEqual(countries.map((country) => country.label))
    expect(locations.reduce((sum, location) => sum + location.value, 0)).toBe(
      countries.reduce((sum, country) => sum + country.value, 0),
    )
  })

  it('uses a recorded city when production data supplies one', () => {
    const user = {
      ...population.users[0],
      city: 'Custom City',
      latitude: 12.34,
      longitude: 56.78,
    }
    expect(locationForUser(user)).toMatchObject({
      label: 'Custom City',
      country: user.country,
      latitude: 12.34,
      longitude: 56.78,
    })
  })
})
