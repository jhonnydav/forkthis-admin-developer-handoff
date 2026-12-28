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


it('uses the generic sample matching the clarified food form without mislabelling restaurant artwork', async()=>{
  vi.stubEnv('VITE_FORKTHIS_FLOW_DEMO','true')
  vi.resetModules()
  const {studioFetch}=await import('./demoApi')
  const generate=async(camera_angle:string,category='ceramic_plate',dish_type='home_cook')=>(await studioFetch('/review-studio-api/api/generate',{method:'POST',body:JSON.stringify({item_name:'Chicken dinner',category,dish_type,camera_angle,aspect_ratio:'1:1',seed:0})})).json()
  expect((await generate('eye_level_0deg')).image_url).toBe('/photos/wrap-square-0.webp')
  expect((await generate('overhead_90deg')).image_url).toBe('/photos/grains-square-0.webp')
  expect((await generate('eye_level_0deg','chipotle','restaurant')).image_url).toBe('/photos/chipotle-square-0.webp')
})
