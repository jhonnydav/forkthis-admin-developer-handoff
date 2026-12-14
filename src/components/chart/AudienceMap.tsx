import { Button } from "@/components/ui/Button"
import { motion, useReducedMotion } from 'framer-motion'
import { useCallback, useState } from 'react'
import clsx from 'clsx'
import { fmtCount } from '@/components/chart/primitives'
import { GeoMap } from '@/components/chart/GeoMap'
import { Segmented } from '@/components/ui'
import type { LocationSlice } from '@/lib/metrics/locations'

type LocationMode = 'countries' | 'cities'

export function AudienceMap({
  countries,
  cities,
}: {
  countries: LocationSlice[]
  cities: LocationSlice[]
}) {
  const reducedMotion = useReducedMotion()
  const [mode, setMode] = useState<LocationMode>('countries')
  const [selection, setSelection] = useState<Partial<Record<LocationMode, string>>>({})
  const points = mode === 'countries' ? countries : cities
  const total = points.reduce((sum, point) => sum + point.value, 0)
  const selected = points.find((point) => point.label === selection[mode]) ?? points[0]
  const select = useCallback(
    (label: string) => setSelection((current) => ({ ...current, [mode]: label })),
    [mode],
  )

  if (!total) {
    return <p className="py-6 text-[13px] text-text-secondary">No people in this period.</p>
  }

  const selectedShare = selected ? Math.round((selected.value / total) * 100) : 0

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <div>
            <p className="text-[11px] font-medium text-text-secondary">Active people</p>
            <p className="mt-0.5 text-[22px] font-bold tabular-nums tracking-[-0.03em] text-text-primary">
              {fmtCount(total)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-text-secondary">Locations shown</p>
            <p className="mt-0.5 text-[22px] font-bold tabular-nums tracking-[-0.03em] text-text-primary">
              {fmtCount(points.length)}
            </p>
          </div>
        </div>
        <Segmented
          value={mode}
          onChange={setMode}
          label="Location detail"
          options={[
            { value: 'countries', label: 'Countries' },
            { value: 'cities', label: 'Cities' },
          ]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(230px,0.8fr)]">
        <GeoMap
          mode={mode}
          points={points}
          selectedLabel={selected?.label ?? null}
          focusedLabel={selection[mode] ?? null}
          onSelect={select}
        />

        <div className="min-w-0">
          {selected && (
            <motion.div
              key={`${mode}:${selected.country}:${selected.label}`}
              aria-live="polite"
              className="mb-3 rounded-xl bg-primary-soft p-4"
              initial={reducedMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.18 }}
            >
                <p className="text-[11px] font-semibold text-text-secondary">
                  {mode === 'cities' ? selected.country : 'Selected country'}
                </p>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <p className="min-w-0 truncate text-[17px] font-bold text-text-primary">{selected.label}</p>
                  <p className="shrink-0 text-[20px] font-bold tabular-nums text-primary">{selectedShare}%</p>
                </div>
                <p className="mt-1 text-[11px] text-text-secondary">
                  {fmtCount(selected.value)} active {selected.value === 1 ? 'person' : 'people'} in this period
                </p>
            </motion.div>
          )}

          <ol className="max-h-[300px] space-y-1 overflow-y-auto pr-1" aria-label={`${mode === 'countries' ? 'Countries' : 'Cities'} ranked by active people`}>
            {points.map((point, index) => {
              const share = Math.round((point.value / total) * 100)
              const isSelected = selected?.label === point.label
              return (
                <li key={`${point.country}:${point.label}`}>
                  <Button variant="plain"
                    type="button"
                    onClick={() => select(point.label)}
                    aria-pressed={isSelected}
                    className={clsx(
                      'grid w-full grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none transition-[background-color,transform] focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.99]',
                      isSelected ? 'bg-primary-soft' : 'hover:bg-background-warm',
                    )}
                  >
                    <span className="text-[10px] font-semibold tabular-nums text-text-tertiary">{index + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-semibold text-text-primary">{point.label}</span>
                      {mode === 'cities' && <span className="block truncate text-[10px] text-text-tertiary">{point.country}</span>}
                    </span>
                    <span className="text-right">
                      <span className="block text-[12px] font-semibold tabular-nums text-text-primary">{fmtCount(point.value)}</span>
                      <span className="block text-[10px] tabular-nums text-text-tertiary">{share}%</span>
                    </span>
                  </Button>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </div>
  )
}
