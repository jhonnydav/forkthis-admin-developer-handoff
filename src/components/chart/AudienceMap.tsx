import { Button } from "@/components/ui/Button"
import { motion, useReducedMotion } from 'framer-motion'
import { useCallback, useState } from 'react'
import clsx from 'clsx'
import { fmtCount } from '@/components/chart/primitives'
import { GeoMap } from '@/components/chart/GeoMap'
import { locationKey } from './locationKey'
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
  const selected = points.find((point) => locationKey(point) === selection[mode]) ?? points[0]
  const select = useCallback(
    (label: string) => setSelection((current) => ({ ...current, [mode]: label })),
    [mode],
  )

  if (!total) {
    return <p className="py-6 text-[13px] text-text-secondary">No people in this period.</p>
  }

  const selectedShare = selected ? Math.round((selected.value / total) * 100) : 0
  const selectedRank = selected ? points.indexOf(selected)+1 : 0
  const selectedCities = mode==='countries' && selected ? cities.filter(city=>city.country===selected.country).sort((a,b)=>b.value-a.value) : []
  const focusedKey = points.some(point=>locationKey(point)===selection[mode]) ? selection[mode] ?? null : null

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <div>
            <p className="text-[11px] font-medium text-text-secondary">Active people</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums tracking-[-0.03em] text-text-primary">
              {fmtCount(total)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-text-secondary">Locations</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums tracking-[-0.03em] text-text-primary">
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

      <div className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1.45fr)_minmax(180px,1fr)]">
        <GeoMap
          mode={mode}
          points={points}
          selectedLabel={selected ? locationKey(selected) : null}
          focusedLabel={focusedKey}
          onSelect={select}
        />

        <div className="min-w-0">
          {selected && <motion.div key={locationKey(selected)} aria-live="polite" className="mb-2 rounded-lg border border-border-default bg-surface-card p-2.5" initial={reducedMotion?false:{opacity:0,y:4}} animate={{opacity:1,y:0}} transition={{duration:reducedMotion?0:0.16}}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[11px] font-medium text-text-secondary">{mode==='cities'?`${selected.country} · Sample city`:'Selected country'}</p><p className="mt-0.5 break-words text-base font-bold text-brand-navy">{selected.label}</p></div><span className="shrink-0 rounded-full bg-background-warm px-2 py-1 text-[11px] font-semibold text-text-secondary">#{selectedRank} of {points.length}</span></div>
            <div className="mt-2 grid grid-cols-2 divide-x divide-border-divider rounded-lg bg-accent-soft px-2.5 py-1.5"><div className="min-w-0 pr-2"><p className="text-lg font-bold leading-tight tabular-nums text-brand-navy">{fmtCount(selected.value)}</p>{' '}<p className="text-[11px] text-text-secondary">{selected.value===1?'active person':'active people'}</p></div><div className="min-w-0 pl-3"><p className="text-lg font-bold leading-tight tabular-nums text-brand-navy">{selectedShare}%</p><p className="text-[11px] text-text-secondary">of {fmtCount(total)} people</p></div></div>
            {selectedCities.length>0&&<div className="mt-3"><p className="mb-1 text-[11px] font-semibold text-text-secondary">Cities in {selected.label} · demo coordinates</p><ul className="grid max-h-32 list-none gap-1 overflow-y-auto p-0" aria-label={`Cities in ${selected.label}`}>{selectedCities.map(city=><li key={locationKey(city)}><Button variant="plain" onClick={()=>{setSelection(current=>({...current,cities:locationKey(city)}));setMode('cities')}} className="flex w-full justify-between gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-background-warm"><span className="min-w-0 truncate">{city.label}</span><span className="shrink-0 font-semibold tabular-nums">{fmtCount(city.value)}</span></Button></li>)}</ul></div>}
          </motion.div>}

          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Ranked locations</p>
          <ol className="max-h-[124px] space-y-0.5 overflow-y-auto pr-1" aria-label={`${mode === 'countries' ? 'Countries' : 'Cities'} ranked by active people`}>
            {points.map((point, index) => {
              const share = Math.round((point.value / total) * 100)
              const isSelected = selected ? locationKey(selected) === locationKey(point) : false
              return (
                <li key={locationKey(point)}>
                  <Button variant="plain"
                    type="button"
                    onClick={() => select(locationKey(point))}
                    aria-pressed={isSelected}
                    className={clsx(
                      'grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left outline-none transition-[background-color,transform] focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.99]',
                      isSelected ? 'bg-accent-soft' : 'hover:bg-background-warm',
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
