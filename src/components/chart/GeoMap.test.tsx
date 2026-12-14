import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GeoMap } from '@/components/chart/GeoMap'

type MockMapInstance = {
  handlers: globalThis.Map<string, () => void>
  setProjection: ReturnType<typeof vi.fn>
  setSky: ReturnType<typeof vi.fn>
}

const mocks = vi.hoisted(() => ({
  instances: [] as MockMapInstance[],
  setWorkerUrl: vi.fn(),
}))

vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url', () => ({ default: 'worker.js' }))

vi.mock('maplibre-gl', () => {
  class Map {
    handlers = new globalThis.Map<string, () => void>()
    setProjection = vi.fn()
    setSky = vi.fn()

    constructor(options: { container: HTMLElement }) {
      options.container.classList.add('maplibregl-map')
      mocks.instances.push(this)
    }

    addControl() { return this }
    loaded() { return true }
    remove() {}
    on(event: string, handler: () => void) {
      this.handlers.set(event, handler)
      return this
    }
  }

  return {
    LngLatBounds: vi.fn(),
    Map,
    Marker: vi.fn(),
    NavigationControl: vi.fn(),
    ScaleControl: vi.fn(),
    setWorkerUrl: mocks.setWorkerUrl,
  }
})

describe('GeoMap', () => {
  it('uses the native globe projection and atmosphere after the style loads', () => {
    render(
      <GeoMap
        mode="countries"
        points={[]}
        selectedLabel={null}
        focusedLabel={null}
        onSelect={() => undefined}
      />,
    )

    const map = mocks.instances.at(-1)
    expect(map).toBeDefined()

    act(() => map?.handlers.get('style.load')?.())

    expect(map?.setProjection).toHaveBeenCalledWith({ type: 'globe' })
    expect(map?.setSky).toHaveBeenCalledWith({
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
    })
  })

  it('keeps MapLibre inside a separate full-size absolute wrapper', () => {
    const { container } = render(
      <GeoMap
        mode="countries"
        points={[]}
        selectedLabel={null}
        focusedLabel={null}
        onSelect={() => undefined}
      />,
    )

    const mapContainer = container.querySelector('.maplibregl-map')
    expect(mapContainer).toHaveClass('h-full', 'w-full')
    expect(mapContainer?.parentElement).toHaveClass('absolute', 'inset-0')
    expect(mapContainer).not.toHaveClass('absolute', 'inset-0')
  })
})
