import { getContentItems, dispatchContent } from '@/state/contentStore'
import { localWorkspaceAllowed } from '@/lib/handoffMode'
import config from './demo-config.json'
import { INITIAL_QSR_RECORDS, type ConsumerCard, type LibraryItem, type UsdaFoodItem } from './types'

export const STUDIO_DEMO = import.meta.env.VITE_FORKTHIS_FLOW_DEMO === 'true'
  && (localWorkspaceAllowed() || import.meta.env.MODE === 'test')
const root = '/review-studio-api'
const photo = (key: string, ratio = 'square', variant = 0) => `/photos/${key}-${ratio}-${variant}.webp`
const date = new Date().toISOString()
const deckPhoto=(key:string)=>key==='chipotle'?'/mockups/items/04_chipotle_carnitas_bowl.png':key==='chickfila'?'/mockups/items/07_chickfila_deluxe.png':photo(key)

const food = (name: string, calories: number, protein_g: number, carbs_g: number, fat_g: number, fiber_g: number): UsdaFoodItem =>
  ({ name, calories, protein_g, carbs_g, fat_g, fiber_g })
const ingredients = [
  food('Chicken breast, cooked', 165, 31, 0, 3.6, 0),
  food('Atlantic salmon, cooked', 206, 22, 0, 12, 0),
  food('Quinoa, cooked', 120, 4.4, 21.3, 1.9, 2.8),
  food('Romaine lettuce', 17, 1.2, 3.3, .3, 2.1),
  food('Black beans, cooked', 132, 8.9, 23.7, .5, 8.7),
  food('Avocado', 160, 2, 8.5, 14.7, 6.7),
  food('Greek yogurt, plain', 59, 10.2, 3.6, .4, 0),
  food('Tomatoes', 18, .9, 3.9, .2, 1.2),
  food('White rice, cooked', 130, 2.7, 28.2, .3, .4),
  food('Lentils, cooked', 116, 9, 20.1, .4, 7.9),
  // Additional demo fixtures mirror the existing USDA offline ingredient set.
  food('Pork carnitas, braised shredded', 212, 26.5, .5, 11.2, 0),
  food('Beef steak, grilled flank / sirloin', 192, 28, 0, 8.2, 0),
  food('Brown rice, steamed', 112, 2.6, 23.5, .9, 1.8),
  food('Monterey Jack cheese, shredded', 373, 24.5, .7, 30.3, 0),
  food('Cheddar cheese, shredded', 403, 24.9, 1.3, 33.1, 0),
  food('Roasted corn salsa', 86, 3.2, 19, 1.2, 2.7),
  food('Asparagus spears, charred', 22, 2.4, 4.1, .2, 2),
  food('Brioche hamburger bun', 290, 8.5, 50, 6.5, 2),
  food('Kale, massaged raw', 49, 4.3, 8.8, .9, 3.6),
  food('Turkey breast, oven-roasted sliced', 104, 18, 2, 2, 0),
  food('Egg, whole, cooked', 155, 12.6, 1.1, 10.6, 0),
  // Additional browser-demo estimates per 100 g, not live USDA results.
  food('Chicken thigh, roasted', 209, 26, 0, 11, 0),
  food('White button mushrooms, raw', 22, 3.1, 3.3, .3, 1),
  food('Cremini mushrooms, raw', 22, 2.5, 4.3, .1, .6),
  food('Broccoli, steamed', 35, 2.4, 7.2, .4, 3.3),
  food('Baby spinach, raw', 23, 2.9, 3.6, .4, 2.2),
  food('Chickpeas, cooked', 164, 8.9, 27.4, 2.6, 7.6),
  food('Firm tofu, plain', 144, 17.3, 2.8, 8.7, 2.3),
  food('Whole wheat pasta, cooked', 149, 6, 30, 1.7, 3.9),
  food('Spaghetti, cooked', 158, 5.8, 30.9, .9, 1.8),
  food('Oats, dry', 389, 16.9, 66.3, 6.9, 10.6),
  food('Blueberries, raw', 57, .7, 14.5, .3, 2.4),
  food('Sweet potato, baked', 90, 2, 20.7, .2, 3.3),
]
const examples = [
  { id: 'salmon', title: 'Lemon Herb Salmon', desc: 'Salmon with lemon and herbs on a white plate.', portions: [[1, 150], [2, 100]], steps: ['Season the salmon with lemon and herbs.', 'Cook the salmon until it flakes and serve with quinoa.'] },
  { id: 'salad', title: 'Grilled Chicken Garden Salad', desc: 'Grilled chicken over greens and chopped vegetables.', portions: [[0, 120], [3, 75], [7, 80]], steps: ['Slice the cooked chicken.', 'Toss the greens and tomatoes and top with chicken.'] },
  { id: 'chipotle', title: 'Carnitas Burrito Bowl', desc: 'A takeaway bowl with carnitas, rice, beans and guacamole.', chain: 'Chipotle', portions: [], steps: ['Start with a carnitas bowl.', 'Ask for black beans and guacamole.'] },
  { id: 'chickfila', title: 'Crispy Chicken Deluxe Sandwich', desc: 'A crispy chicken sandwich with lettuce and tomato.', chain: 'Chick-fil-A', portions: [], steps: ['Start with the deluxe chicken sandwich.', 'Ask for sauce on the side.'] },
]
const totalsKeys = ['calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const
const deck: ConsumerCard[] = examples.map((dish) => {
  const entries = dish.portions.map(([index, grams]) => {
    const base = ingredients[index]
    const values = Object.fromEntries(totalsKeys.map(key => [key, Math.round(base[key] * grams / 10) / 10])) as ConsumerCard['totals']
    return { ...values, id: `${dish.id}-${index}`, name: base.name, grams, unit_label: `${grams}g`, source: 'manual' as const, base_per_100g: base }
  })
  const totals = Object.fromEntries(totalsKeys.map(key => [key, Math.round(entries.reduce((sum, entry) => sum + entry[key], 0) * 10) / 10])) as ConsumerCard['totals']
  return { id: `demo-${dish.id}`, card_type: dish.chain ? 'food_hack' : 'recipe', title: dish.title, subtitle: dish.desc, chain_or_prep: dish.chain ?? '', image_url: deckPhoto(dish.id), dietary_tags: [], ingredients: entries, steps: dish.steps, totals, updated_at: date }
})
const photos: LibraryItem[] = examples.map(({id, title, chain}) => ({
  id: `demo-photo-${id}`, created_at: date, filename: deckPhoto(id).split('/').pop()!, image_url: deckPhoto(id), item_name: title, category: chain ? id : 'ceramic_plate',
  dish_type: chain ? 'restaurant' : 'home_cook', assignment_type: chain ? 'food_hack' : 'recipe', assigned_title: title,
  notes: 'Preloaded sample photo for this demo.', prompt_compiled: 'Supplied demo image; not generated in this session.', white_edge_verified: false,
}))

const store = 'forkthis-flow-demo-v1:'
function rows<T>(name: string, initial: T[]): T[] {
  const stored = localStorage.getItem(store + name)
  return stored ? JSON.parse(stored) as T[] : initial
}
function write<T>(name: string, entries: T[]) { localStorage.setItem(store + name, JSON.stringify(entries)) }

let nextVariant = 0
const titleKey=(title:string)=>title.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
function choosePhoto(title: string, category: string, dishType: string, cameraAngle: string, visualDescription: string): {family:string}|{mockup:string}|null {
  const key=titleKey(title)
  // The fictional creator preset uses the same lidless bowl as its preloaded card.
  // Recover older demo conversations that still carry the generic wrap preset,
  // without matching arbitrary restaurant dishes or claiming a new generation.
  if(dishType==='restaurant'&&cameraAngle==='overhead_90deg'&&key==='carnitas black bean bowl'&&
    (category==='juniper_taqueria_demo'||category==='fast_food_wrap'&&/fictional takeaway bowl/i.test(visualDescription)))return {family:'chipotle'}
  if(dishType==='restaurant'&&category!=='fast_food_wrap'){
    const alias=category==='chipotle'&&['high protein double carnitas burrito bowl','carnitas burrito bowl','double carnitas bowl'].includes(key)?'double carnitas burrito bowl':category==='chickfila'&&key==='crispy chicken deluxe'?'crispy chicken deluxe sandwich':key
    const match=INITIAL_QSR_RECORDS.find(record=>record.category===category&&titleKey(record.item_name)===alias)
    return match?{mockup:match.asset_filename}:null
  }
  if(key==='lemon herb salmon')return {family:'salmon'}
  if(['grilled chicken garden salad','grilled chicken salad','chicken garden salad'].includes(key))return {family:'salad'}
  if(key==='red lentil soup')return {family:'soup'}
  if(['greek yogurt with berries','greek yogurt berries'].includes(key))return {family:'yogurt'}
  if(['chicken wrap','grilled chicken wrap'].includes(key)||key==='chicken dinner'&&cameraAngle==='eye_level_0deg')return {family:'wrap'}
  if(['grilled chicken quinoa bowl','chicken quinoa bowl','chicken grain bowl','harvest chicken bowl'].includes(key)||key==='chicken dinner'&&cameraAngle==='overhead_90deg')return {family:'grains'}
  return null
}

/** Review-only stand-in artwork. It is never reported as an exact food match. */
function demoPlaceholder(foodType: string, angle: string, dishType: string): {photo:{family:string}|{mockup:string}; title:string} {
  if(foodType==='burger')return {photo:{mockup:'10_innout_double_double.png'},title:'Double cheeseburger'}
  if(foodType==='salad')return {photo:{family:'salad'},title:'Grilled chicken garden salad'}
  if(foodType==='soup')return {photo:{family:'soup'},title:'Red lentil soup'}
  if(foodType==='dessert'||foodType==='yogurt')return {photo:{family:'yogurt'},title:'Greek yogurt with berries'}
  if(angle==='eye_level_0deg')return {photo:{family:'wrap'},title:'Grilled chicken wrap'}
  if(dishType==='restaurant')return {photo:{family:'chipotle'},title:'Carnitas takeout bowl'}
  return {photo:{family:'grains'},title:'Grilled chicken and quinoa bowl'}
}

export async function studioFetch(input: string, init?: RequestInit): Promise<Response> {
  if (!STUDIO_DEMO) return fetch(input, init)
  const url = new URL(input, window.location.origin)
  if (url.origin !== location.origin || !url.pathname.startsWith(root + '/api/')) {
    return Response.json({ detail: 'Unavailable in the practice workspace.' }, { status: 404 })
  }
  const route = url.pathname.slice(root.length)
  const method = init?.method ?? 'GET'
  const json = () => JSON.parse(init?.body as string || '{}')
  const unavailable = (detail: string, status = 422) => Response.json({ detail }, { status })
  try {
    if (method === 'GET' && route === '/api/health') return Response.json({ status: 'demo' })
    if (method === 'GET' && route === '/api/config') return Response.json(config)
    if (method === 'GET' && route === '/api/cards') return Response.json({ cards: rows('cards', deck) })
    if (method === 'GET' && route === '/api/library') return Response.json({ items: rows('library', photos) })
    if (method === 'GET' && route === '/api/usda/search') {
      const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
      const terms = normalize(url.searchParams.get('q') ?? '').split(/\s+/).filter(Boolean)
      return Response.json({ source: 'demo', foods: terms.length
        ? ingredients.filter(ing => terms.every(term => normalize(ing.name).includes(term))).slice(0, 6)
        : [] })
    }
    if (method === 'POST' && (route === '/api/generate' || route === '/api/edit')) {
      const req = json()
      const title = String(req.item_name ?? '')
      const source = /^([a-z]+)-(?:square|portrait)-[0-3]\.webp$/.exec(String(req.source_filename ?? ''))
      const matched=route==='/api/edit'?(source&&['grains','wrap'].includes(source[1])?{family:source[1]}:null):choosePhoto(title,String(req.category??''),String(req.dish_type??''),String(req.camera_angle??''),String(req.visual_description??''))
      const fallback=!matched&&route==='/api/generate'&&req.demo_preview===true&&title.trim()?demoPlaceholder(String(req.food_type??''),String(req.camera_angle??''),String(req.dish_type??'')):null
      const picked=matched??fallback?.photo
      const sampleTitle=fallback?.title??(route==='/api/edit'&&typeof req.demo_sample_title==='string'?req.demo_sample_title:undefined)
      if(!picked)return unavailable(route==='/api/edit'?'No distinct pre-rendered edit exists for this example. Connect an image model to refine it.':'No matching pre-rendered food example is available for this dish and restaurant. Try a supported sample or attach a photo. No unrelated food will be substituted.')
      const key='family' in picked?picked.family:null
      const ratio = req.aspect_ratio === '4:5' ? 'portrait' : 'square'
      const instruction = String(req.instruction ?? '')
      const variants=key==='grains'||key==='wrap'
      const variant = route === '/api/edit'
        ? (/light|bright/i.test(instruction) ? 1 : /wider|space|zoom out/i.test(instruction) ? 2 : /softer|muted|saturation/i.test(instruction) ? 3 : null)
        : variants?(Number.isFinite(req.seed) ? Math.abs(Math.trunc(req.seed)) : nextVariant++) % 4:0
      if (variant === null) return unavailable('Demo edits support brighter lighting, more space, or softer colors. Ingredient and object edits need a live image model.')
      const imageUrl='mockup' in picked?`/mockups/items/${picked.mockup}`:photo(key!,ratio,variant)
      const filename=imageUrl.split('/').pop()!
      await new Promise(resolve => setTimeout(resolve, 350))
      return Response.json({
        image_url: sampleTitle?`${imageUrl}?demo_sample=1`:imageUrl, filename, white_edge_verified: false,
        ...(sampleTitle?{demo_sample_title:sampleTitle}:{}),
        prompt_compiled: sampleTitle?`Simulated preview: ${sampleTitle}; not the requested dish. For demo purposes only.`:'Illustrative pre-rendered sample, not a live generated photo or verified restaurant product.',
        seed: Number.isFinite(req.seed) ? req.seed : variant, duration_ms: 350,
        metadata: { plate_reference_loaded: false, restaurant_reference_loaded: false, category: req.category, dish_type: req.dish_type, camera_angle: req.camera_angle, aspect_ratio: 'mockup' in picked?'1:1':ratio==='portrait'?'4:5':'1:1', resolution: 'Illustrative preview', output_format: 'mockup' in picked?'png':'webp' },
      })
    }
    if (method === 'POST' && route === '/api/cards') {
      const payload = json() as ConsumerCard
      if (!payload.title?.trim()) return unavailable('Enter a dish name first.')
      const card = { ...payload, id: payload.id || crypto.randomUUID(), updated_at: new Date().toISOString() }
      const existingReview = getContentItems().find(item => item.studioCardId === card.id)
      if (existingReview && existingReview.status !== 'draft') return unavailable('Return this card to draft from Review before editing.', 409)
      write('cards', [card, ...rows('cards', deck).filter(item => item.id !== card.id)])
      return Response.json({ card })
    }
    if (method === 'POST' && route === '/api/library') {
      const item = { ...json(), id: crypto.randomUUID(), created_at: new Date().toISOString() } as LibraryItem
      write('library', [item, ...rows('library', photos)])
      return Response.json({ item })
    }
    if (method === 'DELETE' && route.startsWith('/api/cards/')) {
      const id = route.split('/').pop()
      const existingReview = getContentItems().find(item => item.studioCardId === id)
      if (existingReview && existingReview.status !== 'draft') return unavailable('Return this card to draft from Review before deleting.', 409)
      write('cards', rows('cards', deck).filter(item => item.id !== id))
      if (existingReview) dispatchContent({type:'delete',id:existingReview.id})
      return Response.json({ ok: true })
    }
    if (method === 'DELETE' && route.startsWith('/api/library/')) {
      write('library', rows('library', photos).filter(item => item.id !== route.split('/').pop()))
      return Response.json({ ok: true })
    }
    if (method === 'POST' && route === '/api/bulk/parse-pdf') {
      const file = (init?.body as FormData).get('file')
      if (!(file instanceof File)) return unavailable('Choose a PDF file.')
      const { readDocument } = await import('@/lib/documentReader')
      const { candidates } = await readDocument(file, 'recipe')
      return Response.json({ source: 'pdf_text', items: candidates.map((candidate, index) => ({
        rowNum: index + 1, rank: index + 1,
        item_name: candidate.fields.find(field => field.field === 'title')?.value || `Recipe ${index + 1}`,
        visual_description: candidate.sourceText,
        category: 'ceramic_plate', dish_type: 'home_cook', match_status: 'no_match',
        guidance: 'Check the extracted dish name and description before saving.',
      })) })
    }
    return unavailable('This action needs a connected service. Try the demo CSV or save a card in this browser.', 501)
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : 'The demo could not complete this action.')
  }
}
