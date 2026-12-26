import type { StudioConfig } from '../types'
import { allRestaurants, nameKey } from './restaurantStore'
import { restaurantSetups } from './restaurantSetups'

/** Offers every approved restaurant in the Studio, keeping the ids the config already uses. */
export function withPromptRestaurants(config: StudioConfig): StudioConfig {
  const restaurants = { ...config.restaurants }
  const known = new Set(Object.values(restaurants).map(r => nameKey(r.display_name)))
  for (const r of allRestaurants()) {
    const prior=Object.entries(restaurants).find(([,entry])=>nameKey(entry.display_name)===nameKey(r.name))
    if(r.status!=='active'||(prior&&prior[1].packaging_type!=='Neutral container; reusable style not approved')||(!prior&&Object.hasOwn(restaurants,r.id)))continue
    known.add(nameKey(r.name))
    restaurants[prior?.[0]??r.id] = {
      display_name: r.name, cuisine_type: 'Restaurant', packaging_type: r.reviewStyle?.branch?.trim() ? 'Neutral container; branch-specific style needs matching branch context' : r.items[0].packaging,
      packaging_material: '', packaging_color_signature: '', default_camera_angle: 'eye_level_0deg',
      negative_prompt: 'logos, text, branding', style_instructions: '',
    }
  }
  // Local profile is selectable immediately; do not treat its evidence as an approved reusable style.
  for(const profile of restaurantSetups()){
    const key=nameKey(profile.name);if(known.has(key)||Object.hasOwn(restaurants,key))continue
    restaurants[key]={display_name:profile.name,cuisine_type:'Restaurant',packaging_type:'Neutral container; reusable style not approved',packaging_material:'',packaging_color_signature:'',default_camera_angle:'eye_level_0deg',negative_prompt:'logos, text, branding',style_instructions:''}
    known.add(key)
  }
  return { ...config, restaurants }
}
