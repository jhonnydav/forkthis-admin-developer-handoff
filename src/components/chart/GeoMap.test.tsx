import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GeoMap } from '@/components/chart/GeoMap'

type MockMapInstance = {
  handlers: globalThis.Map<string, () => void>
  setProjection: ReturnType<typeof vi.fn>
  setSky: ReturnType<typeof vi.fn>
  jumpTo: ReturnType<typeof vi.fn>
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
    jumpTo = vi.fn()
    fitBounds = vi.fn()
    container: HTMLElement

    constructor(options: { container: HTMLElement }) {
      this.container=options.container
      options.container.classList.add('maplibregl-map')
      mocks.instances.push(this)
    }

    getContainer(){return this.container}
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
    Marker: class { setLngLat(){return this} addTo(){return this} remove(){} },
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
      'sky-color':'#F8FBFD',
      'horizon-color':'#DBE8F1',
      'fog-color':'#F3F7FA',
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.65, 5, 0.3, 7, 0],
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
  it('keeps the coordinate fallback selectable during loading and supports resetting the globe', () => {
    const onSelect=vi.fn()
    const point={country:'Canada',label:'Canada',value:3,latitude:56.1,longitude:-106.3}
    render(<GeoMap mode="countries" points={[point]} selectedLabel="Canada\u0000Canada" focusedLabel={null} onSelect={onSelect}/>)
    expect(screen.getByRole('region',{name:'Location coordinates overview'})).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button',{name:/Select Canada, 3 active people/}))
    expect(onSelect).toHaveBeenCalledWith('Canada\u0000Canada')
    const map=mocks.instances.at(-1)!
    act(()=>map.handlers.get('load')?.())
    expect(screen.queryByRole('region',{name:'Location coordinates overview'})).toBeNull()
    fireEvent.click(screen.getByRole('button',{name:'Reset View'}))
    expect(map.jumpTo).toHaveBeenCalledWith({center:[-106.3,56.1],zoom:2.4})
  })

})
