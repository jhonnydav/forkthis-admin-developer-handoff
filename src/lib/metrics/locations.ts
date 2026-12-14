import type { Population, PopulationUser } from '@/models/population'
import { withinWindow, type Range, type Slice } from '@/lib/metrics/window'

export type LocationSlice = Slice & {
  country: string
  latitude: number
  longitude: number
}

type Location = Omit<LocationSlice, 'value'>

const COUNTRY_LOCATIONS: Record<string, Location> = {
  US: { label: 'US', country: 'US', latitude: 39.8, longitude: -98.6 },
  Canada: { label: 'Canada', country: 'Canada', latitude: 56.1, longitude: -106.3 },
  UK: { label: 'UK', country: 'UK', latitude: 54.7, longitude: -3.4 },
  Ireland: { label: 'Ireland', country: 'Ireland', latitude: 53.1, longitude: -8.2 },
  Germany: { label: 'Germany', country: 'Germany', latitude: 51.2, longitude: 10.5 },
  Brazil: { label: 'Brazil', country: 'Brazil', latitude: -14.2, longitude: -51.9 },
  'South Africa': { label: 'South Africa', country: 'South Africa', latitude: -30.6, longitude: 22.9 },
  UAE: { label: 'UAE', country: 'UAE', latitude: 23.4, longitude: 53.8 },
  India: { label: 'India', country: 'India', latitude: 20.6, longitude: 79 },
  Singapore: { label: 'Singapore', country: 'Singapore', latitude: 1.35, longitude: 103.8 },
  Philippines: { label: 'Philippines', country: 'Philippines', latitude: 12.9, longitude: 121.8 },
  Australia: { label: 'Australia', country: 'Australia', latitude: -25.3, longitude: 133.8 },
}

const SAMPLE_CITIES: Record<string, Location[]> = {
  US: [
    { label: 'New York', country: 'US', latitude: 40.71, longitude: -74.01 },
    { label: 'Los Angeles', country: 'US', latitude: 34.05, longitude: -118.24 },
    { label: 'Chicago', country: 'US', latitude: 41.88, longitude: -87.63 },
    { label: 'Miami', country: 'US', latitude: 25.76, longitude: -80.19 },
  ],
  Canada: [
    { label: 'Toronto', country: 'Canada', latitude: 43.65, longitude: -79.38 },
    { label: 'Vancouver', country: 'Canada', latitude: 49.28, longitude: -123.12 },
    { label: 'Montreal', country: 'Canada', latitude: 45.5, longitude: -73.57 },
  ],
  UK: [
    { label: 'London', country: 'UK', latitude: 51.51, longitude: -0.13 },
    { label: 'Manchester', country: 'UK', latitude: 53.48, longitude: -2.24 },
    { label: 'Birmingham', country: 'UK', latitude: 52.49, longitude: -1.9 },
  ],
  Ireland: [
    { label: 'Dublin', country: 'Ireland', latitude: 53.35, longitude: -6.26 },
    { label: 'Cork', country: 'Ireland', latitude: 51.9, longitude: -8.47 },
    { label: 'Galway', country: 'Ireland', latitude: 53.27, longitude: -9.06 },
  ],
  Germany: [
    { label: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.41 },
    { label: 'Munich', country: 'Germany', latitude: 48.14, longitude: 11.58 },
    { label: 'Hamburg', country: 'Germany', latitude: 53.55, longitude: 9.99 },
  ],
  Brazil: [
    { label: 'Sao Paulo', country: 'Brazil', latitude: -23.55, longitude: -46.63 },
    { label: 'Rio de Janeiro', country: 'Brazil', latitude: -22.91, longitude: -43.17 },
    { label: 'Brasilia', country: 'Brazil', latitude: -15.79, longitude: -47.88 },
  ],
  'South Africa': [
    { label: 'Johannesburg', country: 'South Africa', latitude: -26.2, longitude: 28.05 },
    { label: 'Cape Town', country: 'South Africa', latitude: -33.92, longitude: 18.42 },
    { label: 'Durban', country: 'South Africa', latitude: -29.86, longitude: 31.02 },
  ],
  UAE: [
    { label: 'Dubai', country: 'UAE', latitude: 25.2, longitude: 55.27 },
    { label: 'Abu Dhabi', country: 'UAE', latitude: 24.45, longitude: 54.38 },
    { label: 'Sharjah', country: 'UAE', latitude: 25.35, longitude: 55.42 },
  ],
  India: [
    { label: 'Mumbai', country: 'India', latitude: 19.08, longitude: 72.88 },
    { label: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.21 },
    { label: 'Bengaluru', country: 'India', latitude: 12.97, longitude: 77.59 },
  ],
  Singapore: [
    { label: 'Singapore', country: 'Singapore', latitude: 1.35, longitude: 103.82 },
  ],
  Philippines: [
    { label: 'Manila', country: 'Philippines', latitude: 14.6, longitude: 120.98 },
    { label: 'Cebu City', country: 'Philippines', latitude: 10.32, longitude: 123.89 },
    { label: 'Davao City', country: 'Philippines', latitude: 7.19, longitude: 125.46 },
  ],
  Australia: [
    { label: 'Sydney', country: 'Australia', latitude: -33.87, longitude: 151.21 },
    { label: 'Melbourne', country: 'Australia', latitude: -37.81, longitude: 144.96 },
    { label: 'Brisbane', country: 'Australia', latitude: -27.47, longitude: 153.03 },
  ],
}

function stableIndex(value: string, size: number): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % size
}

/**
 * Stable sample enrichment for the generated fixture. A production record's
 * city always wins; no IP lookup or other client-side location inference is
 * performed. Keeping the fallback here makes it easy to remove when the real
 * analytics source supplies `PopulationUser.city`.
 */
export function locationForUser(user: PopulationUser): Location {
  const candidates = SAMPLE_CITIES[user.country]
  if (user.city) {
    const known = candidates?.find((city) => city.label === user.city)
    return known ?? {
      label: user.city,
      country: user.country,
      latitude: user.latitude ?? COUNTRY_LOCATIONS[user.country]?.latitude ?? 0,
      longitude: user.longitude ?? COUNTRY_LOCATIONS[user.country]?.longitude ?? 0,
    }
  }
  if (candidates?.length) return candidates[stableIndex(user.id, candidates.length)]
  const country = COUNTRY_LOCATIONS[user.country]
  return {
    label: `${user.country} city not recorded`,
    country: user.country,
    latitude: country?.latitude ?? 0,
    longitude: country?.longitude ?? 0,
  }
}

export function countryLocationSlices(countries: Slice[]): LocationSlice[] {
  return countries.map((country) => ({
    ...country,
    ...(COUNTRY_LOCATIONS[country.label] ?? {
      country: country.label,
      latitude: 0,
      longitude: 0,
    }),
    label: country.label,
  }))
}

/** City split for people with at least one active session in the window. */
export function activeCityLocations(p: Population, range: Range): LocationSlice[] {
  const activeIds = new Set(
    p.sessions.filter((session) => withinWindow(session.startedAt, range)).map((session) => session.userId),
  )
  const counts = new Map<string, { location: Location; value: number }>()
  for (const user of p.users) {
    if (!activeIds.has(user.id)) continue
    const location = locationForUser(user)
    const key = `${location.country}\u0000${location.label}`
    const current = counts.get(key)
    counts.set(key, { location, value: (current?.value ?? 0) + 1 })
  }
  return [...counts.values()]
    .map(({ location, value }) => ({ ...location, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}
