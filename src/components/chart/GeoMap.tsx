import { Button, LiveMessage } from '@/components/ui'
import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  Map as MapLibreMap, Marker, NavigationControl,
  setWorkerUrl, type ErrorEvent as MapLibreErrorEvent, type StyleSpecification,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { fmtCount } from '@/components/chart/primitives'
import type { LocationSlice } from '@/lib/metrics/locations'

setWorkerUrl(workerUrl)
const mapAsset = (file: string) => `${import.meta.env.BASE_URL}maps/${file}`
/** A local public-domain land layer is sufficient for aggregate analytics.
 * No location markers or audience details are sent to map tile providers. */
const LOCAL_GLOBE_STYLE: StyleSpecification = {
  version: 8,
  sources: { land: { type:'geojson', data: mapAsset('ne-110m-land.geojson'), attribution:'Natural Earth' } },
  layers: [
    {id:'ocean',type:'background',paint:{'background-color':'#DCECF5'}},
    {id:'land',type:'fill',source:'land',paint:{'fill-color':'#F1F4F1','fill-outline-color':'#B5C9CB'}},
    {id:'coast',type:'line',source:'land',paint:{'line-color':'#ADC2C6','line-width':0.65,'line-opacity':0.8}},
  ],
}
import { locationKey } from './locationKey'
const hasCoordinates = (point: LocationSlice) => Number.isFinite(point.longitude) && Number.isFinite(point.latitude) && Math.abs(point.longitude) <= 180 && Math.abs(point.latitude) <= 90 && (point.longitude !== 0 || point.latitude !== 0) && !point.label.endsWith('city not recorded')

type GeoMapProps = {
  mode: 'countries' | 'cities'
  points: LocationSlice[]
  /** Stable compound keys distinguish cities with the same name. */
  selectedLabel: string | null
  focusedLabel: string | null
  onSelect: (key: string) => void
}

/** A coordinate-only view remains interactive when basemap tiles or WebGL are
 * unavailable. It never substitutes invented borders or inferred locations. */
function CoordinateOverview({ points, selectedLabel, onSelect }: Pick<GeoMapProps,'points'|'selectedLabel'|'onSelect'>) {
  const visible = points.filter(hasCoordinates)
  const total = points.reduce((sum, point) => sum + point.value, 0)
  const max = Math.max(1,...visible.map(point=>point.value))
  return <div className="relative h-full min-h-[210px] overflow-hidden rounded-lg border border-border-default bg-[#E8F1F6]" role="region" aria-label="Location coordinates overview">
    <div className="absolute inset-x-7 bottom-7 top-7 border border-border-strong/50" aria-hidden="true">
      <img src={mapAsset('ne-110m-land.svg')} alt="" className="absolute inset-0 size-full object-fill" draggable={false}/>
      {[0,25,50,75,100].map(position=><div key={position} className="absolute inset-y-0 border-l border-border-strong/40" style={{left:`${position}%`}} />)}
      {[0,25,50,75,100].map(position=><div key={position} className="absolute inset-x-0 border-t border-border-strong/40" style={{top:`${position}%`}} />)}
      <span className="absolute -left-6 -top-2 text-[10px] text-text-tertiary">90°N</span><span className="absolute -left-6 top-1/2 text-[10px] text-text-tertiary">0°</span><span className="absolute -left-6 -bottom-2 text-[10px] text-text-tertiary">90°S</span>
      <span className="absolute -bottom-5 left-0 text-[10px] text-text-tertiary">180°W</span><span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] text-text-tertiary">0°</span><span className="absolute -bottom-5 right-0 text-[10px] text-text-tertiary">180°E</span>
    </div>
    <div className="absolute inset-x-7 bottom-7 top-7">
      {visible.map(point=>{const key=locationKey(point), isSelected=key===selectedLabel, share=total?Math.round(point.value/total*100):0, size=28+Math.sqrt(point.value/max)*12
        return <Button key={key} variant="plain" aria-label={`Select ${point.label}, ${fmtCount(point.value)} active people, ${share}%`} aria-pressed={isSelected} title={`${point.label}: ${fmtCount(point.value)} active people (${share}%)`} onClick={()=>onSelect(key)} className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-surface-card p-0 text-[11px] font-bold tabular-nums text-on-selected shadow-raised transition-colors hover:z-20 ${isSelected?'z-10 bg-[var(--color-accent-button,#C74E00)] text-[var(--color-on-accent-button,#ffffff)] hover:bg-[var(--color-accent-button,#C74E00)]':'bg-brand-navy hover:bg-[#385780]'}`} style={{left:`${(point.longitude+180)/360*100}%`,top:`${(90-point.latitude)/180*100}%`,width:size,height:size}}>{fmtCount(point.value)}</Button>})}
    </div>
  </div>
}

export function GeoMap({ mode, points, selectedLabel, focusedLabel, onSelect }: GeoMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<{key:string;marker:Marker;button:HTMLButtonElement;root:HTMLElement}[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const reducedMotion = useReducedMotion()
  const pendingPoints = useRef(points)
  pendingPoints.current=points

  useEffect(() => {
    if (!containerRef.current) return
    let map: MapLibreMap
    setIsLoaded(false); setLoadError(false)
    try {
      map = new MapLibreMap({container:containerRef.current,style:import.meta.env.VITE_MAP_STYLE_URL?.trim()||LOCAL_GLOBE_STYLE,center:[8,18],zoom:0.9,minZoom:0.1,maxZoom:7,attributionControl:{compact:true},cooperativeGestures:true})
    } catch { const frame=window.requestAnimationFrame(()=>setLoadError(true)); return()=>window.cancelAnimationFrame(frame) }
    mapRef.current=map
    map.addControl(new NavigationControl({showCompass:false,showZoom:true,visualizePitch:false}),'top-right')
    const timeout=window.setTimeout(()=>{if(!map.loaded())setLoadError(true)},10000)
    const handleStyleLoad=()=>{
      map.setProjection({type:'globe'})
      map.setSky({'sky-color':'#F8FBFD','horizon-color':'#DBE8F1','fog-color':'#F3F7FA','atmosphere-blend':['interpolate',['linear'],['zoom'],0,0.65,5,0.3,7,0]})
    }
    const handleLoad=()=>{window.clearTimeout(timeout);setIsLoaded(true);setLoadError(false)}
    const handleError=(_event:MapLibreErrorEvent)=>{if(!map.loaded())setLoadError(true)}
    map.on('style.load',handleStyleLoad);map.on('load',handleLoad);map.on('error',handleError)
    return()=>{window.clearTimeout(timeout);markersRef.current=[];map.remove();mapRef.current=null}
  },[attempt])

  const resetView = () => {
    const map=mapRef.current;if(!map)return
    const visible=pendingPoints.current.filter(hasCoordinates)
    // Reset restores globe overview scale while keeping the selected location
    // on the visible hemisphere. Other locations remain in the ranked list.
    if (visible.length===1) map.jumpTo({center:[visible[0].longitude,visible[0].latitude],zoom:mode==='countries'?2.4:5})
    else {
      const target=visible.find(point=>locationKey(point)===selectedLabel) ?? visible[0]
      map.jumpTo({center:target?[target.longitude,target.latitude]:[8,18],zoom:map.getContainer().clientWidth>=560?1.05:0.68,bearing:0,pitch:0})
    }
  }

  useEffect(()=>{
    const map=mapRef.current;if(!map)return
    markersRef.current.forEach(entry=>entry.marker.remove())
    const total=points.reduce((sum,point)=>sum+point.value,0), max=Math.max(1,...points.map(point=>point.value))
    markersRef.current=points.filter(hasCoordinates).map(point=>{
      const key=locationKey(point),root=document.createElement('div'),button=document.createElement('button')
      root.className='audience-map-marker-root'
      const share=total?Math.round(point.value/total*100):0, size=28+Math.sqrt(point.value/max)*(mode==='countries'?16:12)
      button.type='button';button.className='audience-map-marker';button.dataset.label=point.label;button.style.setProperty('--audience-marker-size',`${size}px`)
      button.setAttribute('aria-label',`Select ${point.label}, ${fmtCount(point.value)} active ${point.value===1?'person':'people'}, ${share}%`)
      button.title=`${point.label}: ${fmtCount(point.value)} active people (${share}%)`
      button.addEventListener('pointerdown',event=>event.stopPropagation())
      button.addEventListener('click',event=>{event.stopPropagation();onSelect(key)})
      const value=document.createElement('span');value.className='audience-map-marker-value';value.textContent=fmtCount(point.value);value.setAttribute('aria-hidden','true');button.append(value);root.append(button)
      return {key,button,root,marker:new Marker({element:root,anchor:'center',opacityWhenCovered:0}).setLngLat([point.longitude,point.latitude]).addTo(map)}
    })
    if (points.length && !focusedLabel) resetView()
    return()=>{markersRef.current.forEach(entry=>entry.marker.remove());markersRef.current=[]}
    // Selection-only updates below preserve focus on the original marker.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[attempt,mode,onSelect,points])

  useEffect(()=>{
    for (const {key,button,root} of markersRef.current){const active=key===selectedLabel;button.setAttribute('aria-pressed',String(active));root.style.zIndex=active?'3':'1'}
  },[attempt,mode,points,selectedLabel])

  useEffect(()=>{
    const map=mapRef.current;if(!map||!focusedLabel)return
    const point=points.find(p=>locationKey(p)===focusedLabel);if(!point||!hasCoordinates(point))return
    map.flyTo({center:[point.longitude,point.latitude],zoom:Math.max(map.getZoom(),mode==='countries'?2.5:4.2),duration:reducedMotion?0:450})
  },[attempt,focusedLabel,mode,points,reducedMotion])

  return <div className="audience-globe min-w-0 overflow-hidden rounded-xl border border-border-default bg-surface-card" role="region" aria-label={`Interactive 3D globe showing active people by ${mode==='countries'?'country':'city'}`}>
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
      <div className="min-w-0"><span className="block text-[13px] font-semibold text-brand-navy">Active audience by {mode==='countries'?'country':'city'}</span><span className="text-[11px] text-text-secondary">{isLoaded&&!loadError?'Globe overview':'Geographic overview'}</span></div>
      {isLoaded&&!loadError?<Button variant="secondary" size="sm" onClick={resetView}>Reset View</Button>:loadError&&<Button variant="secondary" size="sm" onClick={()=>setAttempt(value=>value+1)}>Retry Globe</Button>}
    </div>
    <div className="relative mx-2 h-[250px] overflow-hidden rounded-lg border border-border-divider bg-[#F3F7FA] sm:h-[300px] xl:h-[330px]">
      <div className="absolute inset-0" inert={!isLoaded||loadError}><div ref={containerRef} className="h-full w-full" /></div>
      {(!isLoaded||loadError)&&<div className="absolute inset-0 z-10 p-1.5"><CoordinateOverview points={points} selectedLabel={selectedLabel} onSelect={onSelect}/></div>}
    </div>
    <div className="px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-text-secondary" aria-label="Map legend">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-brand-navy" aria-hidden/>Location</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--color-accent-button,#C74E00)]" aria-hidden/>Selected</span>
        <span>Marker size = active people</span>
      </div>
      <LiveMessage role="status" className="mt-1 text-[11px] text-text-secondary">{loadError?'Globe unavailable. The flat map and ranked counts remain usable.':!isLoaded?'Loading globe. The flat map remains interactive.':'Drag to reveal other locations. Select a location or use +/− to zoom.'}</LiveMessage>
    </div>
  </div>
}
