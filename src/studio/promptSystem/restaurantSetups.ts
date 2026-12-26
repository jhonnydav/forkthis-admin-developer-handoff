import type { RestaurantEvidence } from './restaurantHandoff'
import { nameKey, allRestaurants } from './restaurantStore'

/** A local editor-approved restaurant profile is not an approved image style. */
export type RestaurantSetup = RestaurantEvidence & { references: {name:string;src:string;id?:string}[]; researchPrompt?:string; savedAt?:string; recordId?:string }
const KEY='forkthis-restaurant-setups-v1'
export function readRestaurantSetups(): RestaurantSetup[] {
  const raw=localStorage.getItem(KEY)
  if(raw===null)return []
  const rows:unknown=JSON.parse(raw)
  if(!Array.isArray(rows)||rows.some(row=>!row||typeof row.name!=='string'||typeof row.dish!=='string'||!Array.isArray(row.references)))throw Error('Existing restaurant profiles could not be read. Nothing was replaced.')
  return rows as RestaurantSetup[]
}
export function restaurantSetups():RestaurantSetup[]{try{return readRestaurantSetups()}catch{return []}}
export const isReadyRestaurantSetup=(profile:RestaurantSetup|undefined):profile is RestaurantSetup=>Boolean(profile?.dish.trim()&&profile.foodType&&profile.packaging.trim()&&(profile.evidence.trim()||profile.references.length))
export function getRestaurantSetup(name:string){return restaurantSetups().find(row=>nameKey(row.name)===nameKey(name))}
export function saveRestaurantSetup(brief:RestaurantSetup){
  const prior=readRestaurantSetups(),key=nameKey(brief.name)
  if(!key)throw Error('Enter a restaurant name.')
  if(prior.some(row=>nameKey(row.name)===key)||allRestaurants().some(row=>nameKey(row.name)===key))throw Error('This restaurant already exists. Nothing was replaced.')
  localStorage.setItem(KEY,JSON.stringify([...prior,{...brief,recordId:crypto.randomUUID(),savedAt:new Date().toISOString()}]))
}
