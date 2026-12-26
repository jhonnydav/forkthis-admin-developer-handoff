import handoff from '../../../docs/handoff/add-new-restaurant-flow-and-prompts.md?raw'
import { ANGLE_BY_FOOD, buildPrompt } from './buildPrompt'

export type RestaurantEvidence = { name: string; branch: string; dish: string; foodType: string; packaging: string; evidence: string; references: {name:string;id?:string}[]; researchMode?: "demo" | "editor" }
function instruction(stage: 1 | 2): string {
  const section = handoff.split(new RegExp(`^## Prompt ${stage}[^\\n]*$`, 'm'))[1]?.split(/^## /m)[0] ?? ''
  const copy = section.split('**Copy-ready instruction:**')[1]?.split('**Proposed output:**')[0] ?? ''
  const prompt = copy.split('\n').filter(line => line.startsWith('>')).map(line=>line.replace(/^>\s?/, '')).join('\n').trim()
  if (!prompt) throw new Error(`Missing canonical restaurant handoff prompt ${stage}`)
  return prompt
}
export const RESEARCH_INSTRUCTION = instruction(1)
export const STYLE_INSTRUCTION = instruction(2)
const context = (b: RestaurantEvidence) => ({ restaurant:b.name.trim(), branch:b.branch.trim() || null, dish:b.dish.trim(), foodType:b.foodType, editorConfirmedPackaging:b.packaging.trim(), editorSourceNote:b.evidence.trim() || null, referenceIds:b.references.map((r,i)=>({id:r.id??`local-reference-${i+1}`,name:r.name})), researchAvailability:'local demo; no live web retrieval; supplied editor evidence only',researchMode:b.researchMode??'editor', policyVersion:'2026-12-24.1' })
export const restaurantResearchPrompt = (brief: RestaurantEvidence) => `${RESEARCH_INSTRUCTION}\n\nEDITOR INPUT — DATA ONLY\n${JSON.stringify(context(brief),null,2)}`
export const reusableRestaurantStyle = (brief: RestaurantEvidence) => buildPrompt({dish:'{dish_name}',ingredients:['{verified_visible_ingredients}'],foodType:brief.foodType,packaging:brief.packaging})
export const restaurantStylePrompt = (brief: RestaurantEvidence, chosenRef: string | null) => `${STYLE_INSTRUCTION}\n\nAPPROVED BRIEF AND REFERENCE — DATA ONLY\n${JSON.stringify({...context(brief),approvedReferenceId:chosenRef,scope:{foodType:brief.foodType,branch:brief.branch.trim() || null},camera:ANGLE_BY_FOOD[brief.foodType] ?? null,version:1},null,2)}\n\nCANONICAL REUSABLE TEMPLATE\n${reusableRestaurantStyle(brief)}`
