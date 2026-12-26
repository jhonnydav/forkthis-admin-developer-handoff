import { useSyncExternalStore } from 'react'
import type { ContentItem } from '@/models/content'

export const parityRoute = '/__forkthis_demo/catalogue/v1'
export const parityId = (id: string) => /^parity-[a-z0-9][a-z0-9-]{0,62}$/.test(id)
export function parityPublicId(item:ContentItem) {
  if(parityId(item.id)) return item.id
  const projected=item.localQaProjection?.publicId
  return projected && /^parity-opt-[a-f0-9-]{36}$/.test(projected) && parityId(projected) ? projected : null
}
export function toParityDish(item: ContentItem) {
  const id=parityPublicId(item)
  if (!id || item.status !== 'published' || item.kind === 'restaurant') return null
  const p = item.payload
  const known = (k: 'calories'|'protein'|'carbs'|'fat') => !(item.localQaProjection && p[k]===0 && !item.localQaProjection.knownZeros.includes(k)) && !item.parityUnknownNutrition?.includes(k) && typeof p[k] === 'number' && Number.isFinite(p[k]) && p[k] >= 0 ? p[k] : null
  const image = /^\/img\/figma-2026-10\/([a-f0-9]{5})(?:-1024\.webp)?$/.exec(p.image || '')
  return {
    id, kind: item.kind, status: 'published' as const, title: p.title, description: p.description,
    restaurant: item.kind === 'hack' ? item.payload.restaurant || null : null,
    imageUrl: image ? 'http://127.0.0.1:5294/img/figma-2026-10/' + image[1] + '-1024.webp' : null,
    nutrition: { calories: known('calories'), proteinG: known('protein'), carbsG: known('carbs'), fatG: known('fat') },
    tags: p.filterTags ?? [],
    ingredients: item.kind === 'recipe' ? item.payload.ingredients : item.studioSnapshot?.ingredients.map(i => [i.name,i.unit_label || (i.grams != null ? i.grams+'g' : '')].filter(Boolean).join(' · ')) ?? [],
    order: item.kind === 'hack' ? item.payload.orderScript : [],
    steps: item.kind === 'recipe' ? item.payload.steps : [],
  }
}
export type ParitySync = 'idle'|'sending'|'synced'|'failed'
type Mutation = {op:'upsert';item:NonNullable<ReturnType<typeof toParityDish>>} | {op:'withdraw';id:string}
export function createPreviewPublisher(write: (body:Mutation)=>Promise<void>) {
  let queue: Promise<void> = Promise.resolve()
  const receipts = new Map<string,ParitySync>()
  const revisions = new Map<string,number>()
  const listeners = new Set<()=>void>()
  const set = (id:string,status:ParitySync) => { receipts.set(id,status); for(const notify of listeners) notify() }
  return {
    subscribe(callback:()=>void) {listeners.add(callback);return ()=>{listeners.delete(callback)}},
    read(id:string):ParitySync {return receipts.get(id) ?? 'idle'},
    send(body:Mutation) {
      const id = body.op === 'upsert' ? body.item.id : body.id
      const version=(revisions.get(id) ?? 0)+1;revisions.set(id,version);set(id,'sending')
      queue = queue.then(async()=>{
        if(revisions.get(id)!==version) return
        try {await write(body); if(revisions.get(id)===version) set(id,'synced')}
        catch {if(revisions.get(id)===version) set(id,'failed')}
      })
      return queue
    },
  }
}
const publisher = createPreviewPublisher(async body=>{
  const response = await fetch(parityRoute,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
  if(!response.ok || (await response.json()).ok !== true) throw Error('Local catalogue update failed')
})
export function useParityReceipt(id:string) {return useSyncExternalStore(publisher.subscribe,()=>publisher.read(id))}
export function parityPreviewEnabled() {return import.meta.env.DEV && import.meta.env.MODE !== 'test' && typeof location !== 'undefined' && /^http:\/\/(127\.0\.0\.1|localhost):5294$/.test(location.origin)}
/** Only reserved synthetic QA ids; never export the Admin store, author or drafts. */
export function syncParityDecision(entries: readonly ContentItem[], ids: readonly string[], target: string) {
  if (!parityPreviewEnabled() || (target !== 'published' && target !== 'unpublished')) return
  for (const id of ids) {
    const record = entries.find(it=>it.id===id && it.status===target && it.kind!=='restaurant')
    if(!record) continue
    const publicId=parityPublicId(record)
    if(!publicId) continue
    const item=toParityDish(record)
    if(item) void publisher.send({op:'upsert',item})
    else if(target==='unpublished') void publisher.send({op:'withdraw',id:publicId})
  }
}
