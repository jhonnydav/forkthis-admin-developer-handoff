import { Notice } from '@/components/ui/Feedback'
import { LiveMessage } from "@/components/ui"
import { useEffect, useRef, useState } from 'react'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type ErrorEvent as MapLibreErrorEvent,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { fmtCount } from '@/components/chart/primitives'
import type { LocationSlice } from '@/lib/metrics/locations'

setWorkerUrl(workerUrl)

const DEFAULT_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'

type GeoMapProps = {
  mode: 'countries' | 'cities'
  points: LocationSlice[]
  selectedLabel: string | null
  focusedLabel: string | null
  onSelect: (label: string) => void
}

export function GeoMap({ mode, points, selectedLabel, focusedLabel, onSelect }: GeoMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Marker[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!containerRef.current) return

    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: import.meta.env.VITE_MAP_STYLE_URL?.trim() || DEFAULT_STYLE_URL,
        center: [8, 18],
        zoom: 1.15,
        minZoom: 0.1,
        maxZoom: 12,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      })
    } catch {
      const frame = window.requestAnimationFrame(() => setLoadError(true))
      return () => window.cancelAnimationFrame(frame)
    }

    mapRef.current = map
    map.addControl(new NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }), 'top-right')
    map.addControl(new ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left')

    const handleStyleLoad = () => {
      map.setProjection({ type: 'globe' })
      map.setSky({
        'atmosphere-blend': [
          'interpolate',
          ['linear'],
          ['zoom'],
          0, 1,
          5, 1,
          7, 0,
        ],
      })
    }
    const handleLoad = () => {
      setIsLoaded(true)
      setLoadError(false)
    }
    const handleError = (_event: MapLibreErrorEvent) => {
      if (!map.loaded()) setLoadError(true)
    }

    map.on('style.load', handleStyleLoad)
    map.on('load', handleLoad)
    map.on('error', handleError)

    return () => {
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((marker) => marker.remove())
    const total = points.reduce((sum, point) => sum + point.value, 0)
    const max = Math.max(1, ...points.map((point) => point.value))

    markersRef.current = points.map((point) => {
      const root = document.createElement('div')
      root.className = 'audience-map-marker-root'

      const button = document.createElement('button')
      const share = total ? Math.round((point.value / total) * 100) : 0
      const size = (mode === 'countries' ? 18 : 13)
        + Math.sqrt(point.value / max) * (mode === 'countries' ? 22 : 16)
      const isSelected = selectedLabel === point.label

      button.type = 'button'
      button.className = 'audience-map-marker'
      button.style.setProperty('--audience-marker-size', `${size}px`)
      button.setAttribute(
        'aria-label',
        `Select ${point.label}, ${fmtCount(point.value)} active ${point.value === 1 ? 'person' : 'people'}, ${share}%`,
      )
      button.setAttribute('aria-pressed', String(isSelected))
      button.title = `${point.label}: ${fmtCount(point.value)} active ${point.value === 1 ? 'person' : 'people'} (${share}%)`
      button.addEventListener('pointerdown', (event) => event.stopPropagation())
      button.addEventListener('pointerup', (event) => {
        event.stopPropagation()
        onSelect(point.label)
      })
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        if (event.detail === 0) onSelect(point.label)
      })

      const value = document.createElement('span')
      value.className = 'audience-map-marker-value'
      value.textContent = fmtCount(point.value)
      value.setAttribute('aria-hidden', 'true')
      button.append(value)
      root.append(button)

      return new Marker({ element: root, anchor: 'center' })
        .setLngLat([point.longitude, point.latitude])
        .addTo(map)
    })

    if (points.length > 1 && !focusedLabel) {
      const compactMap = map.getContainer().clientWidth < 560
      const initial = points.find((point) => point.label === selectedLabel) ?? points[0]
      if (compactMap && initial) {
        map.jumpTo({
          center: [initial.longitude, initial.latitude],
          zoom: mode === 'countries' ? 1.1 : 3,
        })
      } else {
        const bounds = points.reduce(
          (current, point) => current.extend([point.longitude, point.latitude]),
          new LngLatBounds(),
        )
        map.fitBounds(bounds, {
          padding: { top: 54, right: 54, bottom: 44, left: 54 },
          maxZoom: mode === 'countries' ? 2.4 : 3.5,
          duration: 0,
        })
      }
    }

    return () => {
      markersRef.current.forEach((marker) => marker.remove())
      markersRef.current = []
    }
  }, [focusedLabel, mode, onSelect, points, selectedLabel])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusedLabel) return
    const focused = points.find((point) => point.label === focusedLabel)
    if (!focused) return

    map.flyTo({
      center: [focused.longitude, focused.latitude],
      zoom: Math.max(map.getZoom(), mode === 'countries' ? 3.2 : 7),
      duration: 650,
    })
  }, [focusedLabel, mode, points])

  return (
    <div
      className="relative min-h-[300px] overflow-hidden rounded-xl border border-border-default bg-background-warm sm:min-h-[360px]"
      role="region"
      aria-label={`Interactive 3D globe showing active people by ${mode === 'countries' ? 'country' : 'city'}`}
    >
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {!isLoaded && !loadError && (
        <LiveMessage as="div" className="absolute inset-0 grid place-items-center bg-background-warm" role="status">
          <span className="rounded-full bg-surface-card px-3 py-2 text-[11px] font-medium text-text-secondary">
            Loading 3D globe…
          </span>
        </LiveMessage>
      )}

      {loadError && (
        <Notice tone="error"  className="absolute inset-x-3 top-3 z-10 rounded-lg border border-border-default bg-surface-card/95 px-3 py-2 shadow-raised" >
          <p className="text-[11px] font-semibold text-text-primary">Globe tiles could not load.</p>
          <p className="mt-0.5 text-[10px] text-text-secondary">Location metrics remain available in the ranked list.</p>
        </Notice>
      )}

      <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-surface-card/90 px-2.5 py-1 text-[9px] font-semibold text-text-primary shadow-raised">
        Interactive 3D globe
      </div>

      <div className="pointer-events-none absolute bottom-2 right-2 z-10 rounded-md bg-surface-card/90 px-2 py-1 text-[9px] font-medium text-text-secondary">
        Drag to rotate · Use +/− or Ctrl + scroll to zoom
      </div>
    </div>
  )
}
