import {parityPreviewEnabled} from './parityCatalogue'
const modeKey='forkthis-admin:local-qa-authoring'
const newIdsKey='forkthis-admin:local-qa-new-ids'
export function isQaAuthoring() {
  try {return parityPreviewEnabled() && sessionStorage.getItem(modeKey)==='yes'} catch {return false}
}
export function setQaAuthoring(on:boolean) {
  if(!parityPreviewEnabled()) return
  try {if(on) sessionStorage.setItem(modeKey,'yes');else {sessionStorage.removeItem(modeKey);sessionStorage.removeItem(newIdsKey)}} catch { /* fail closed */ }
}
function ids():string[] {try {const a=JSON.parse(sessionStorage.getItem(newIdsKey)||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string'):[]}catch{return []}}
export function markNewQaDraft(id:string) {
  if(!isQaAuthoring()) return
  try{sessionStorage.setItem(newIdsKey,JSON.stringify([...new Set([...ids(),id])]))}catch{/* cannot opt in */}
}
export function isNewQaDraft(id:string){return isQaAuthoring() && ids().includes(id)}
