import type { LocationSlice } from '@/lib/metrics/locations'
export const locationKey = (point: LocationSlice) => `${point.country}\u0000${point.label}`
