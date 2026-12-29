import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

it('offers expanded demo lookup data without returning an unrelated food for unknown queries', async () => {
  vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'true')
  vi.resetModules()
  const { studioFetch } = await import('./demoApi')
  const search = async (query: string) => (await studioFetch(`/review-studio-api/api/usda/search?q=${encodeURIComponent(query)}`)).json()
  expect((await search('mushrooms')).foods).toEqual([
    expect.objectContaining({ name: 'White button mushrooms, raw' }),
    expect.objectContaining({ name: 'Cremini mushrooms, raw' }),
  ])
  expect((await search('tofu')).foods).toEqual([expect.objectContaining({ name: 'Firm tofu, plain', protein_g: 17.3 })])
  expect((await search('not-a-listed-ingredient')).foods).toEqual([])
})


it('uses only matching illustrative sample families and never substitutes arbitrary restaurant artwork', async()=>{
  vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO','true')
  vi.resetModules()
  const {studioFetch}=await import('./demoApi')
  const generate=async(item_name:string,camera_angle='overhead_90deg',category='ceramic_plate',dish_type='home_cook',seed=0)=>(await studioFetch('/review-studio-api/api/generate',{method:'POST',body:JSON.stringify({item_name,category,dish_type,camera_angle,aspect_ratio:'1:1',seed})}))
  expect((await (await generate('Chicken dinner','eye_level_0deg')).json()).image_url).toBe('/photos/wrap-square-0.webp')
  expect((await (await generate('Chicken dinner')).json()).image_url).toBe('/photos/grains-square-0.webp')
  expect((await generate('Chicken dinner','eye_level_0deg','chipotle','restaurant')).status).toBe(422)
  expect((await (await generate('Double Carnitas Burrito Bowl','overhead_90deg','chipotle','restaurant')).json()).image_url).toBe('/mockups/items/04_chipotle_carnitas_bowl.png')
  expect((await generate('Unknown seafood dish')).status).toBe(422)
  const salmon=await (await generate('Lemon Herb Salmon','overhead_90deg','ceramic_plate','home_cook',3)).json()
  expect(salmon.image_url).toBe('/photos/salmon-square-0.webp');expect(salmon.prompt_compiled).toContain('Illustrative pre-rendered sample')
  const edit=await studioFetch('/review-studio-api/api/edit',{method:'POST',body:JSON.stringify({source_filename:'salmon-square-0.webp',instruction:'brighter'})});expect(edit.status).toBe(422)
})

it('generates the prefilled recipe and fictional Fast Hack without a live image service', async () => {
  vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO', 'true')
  vi.resetModules()
  const { studioFetch } = await import('./demoApi')
  const { creatorDemoPreset } = await import('./creatorDemoPresets')
  const recipe = creatorDemoPreset('recipe')
  const hack = creatorDemoPreset('food_hack')
  const generate = (item_name:string, category:string, dish_type:string, visual_description:string, camera_angle='overhead_90deg') => studioFetch('/review-studio-api/api/generate', {method:'POST', body:JSON.stringify({item_name, category, dish_type, visual_description, camera_angle, aspect_ratio:'1:1', seed:1})})
  const recipeResult = await generate(recipe.title, 'meal_prep_bowl', 'home_cook', recipe.subtitle)
  expect(recipeResult.status).toBe(200)
  expect((await recipeResult.json()).image_url).toBe('/photos/grains-square-1.webp')
  const hackResult = await generate(hack.title, 'juniper_taqueria_demo', 'restaurant', hack.subtitle)
  expect(hackResult.status).toBe(200)
  expect((await hackResult.json()).image_url).toBe('/photos/chipotle-square-0.webp')
  const existingSession = await generate(hack.title, 'fast_food_wrap', 'restaurant', hack.subtitle)
  expect(existingSession.status).toBe(200)
  expect((await existingSession.json()).image_url).toBe('/photos/chipotle-square-0.webp')
  expect((await generate(hack.title, 'fast_food_wrap', 'restaurant', 'An unknown real restaurant order')).status).toBe(422)
  expect((await generate(hack.title, 'juniper_taqueria_demo', 'restaurant', hack.subtitle,'eye_level_0deg')).status).toBe(422)
})
