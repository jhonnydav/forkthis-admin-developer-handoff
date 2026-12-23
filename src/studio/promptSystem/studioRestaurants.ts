import type { StudioConfig } from '../types'
import { allRestaurants, nameKey } from './restaurantStore'

/** Offers every approved restaurant in the Studio, keeping the ids the config already uses. */
export function withPromptRestaurants(config: StudioConfig): StudioConfig {
  const restaurants = { ...config.restaurants }
  const known = new Set(Object.values(restaurants).map(r => nameKey(r.display_name)))
  for (const r of allRestaurants()) {
    if (r.status !== 'active' || known.has(nameKey(r.name)) || Object.hasOwn(restaurants, r.id)) continue
    restaurants[r.id] = {
      display_name: r.name, cuisine_type: 'Restaurant', packaging_type: r.items[0].packaging,
      packaging_material: '', packaging_color_signature: '', default_camera_angle: 'eye_level_0deg',
      negative_prompt: 'logos, text, branding', style_instructions: '',
    }
  }
  return { ...config, restaurants }
}
