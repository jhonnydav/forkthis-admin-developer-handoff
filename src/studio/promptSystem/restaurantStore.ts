import { ANGLE_BY_FOOD, RESTAURANTS, parseNewRestaurant, type Angle, type Item, type Restaurant } from './buildPrompt'

// Restaurants added by an admin stay in this browser, like other local drafts.
const KEY = 'forkthis-restaurants-v1'
const ALIASES: Record<string, string> = { innout: 'innoutburger' }
export const nameKey = (name: string) => {
  const key = name.replace(/\s+style$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '')
  return ALIASES[key] ?? key
}

export function customRestaurants(): Restaurant[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(rows) ? rows as Restaurant[] : []
  } catch { return [] }
}
const write = (rows: Restaurant[]) => localStorage.setItem(KEY, JSON.stringify(rows))
export const allRestaurants = (): Restaurant[] => [...RESTAURANTS, ...customRestaurants()]

export function saveDraft(json: string): Restaurant {
  const draft = parseNewRestaurant(json.replace(/^\s*```(?:json)?|```\s*$/g, ''))
  if (allRestaurants().some(r => r.id === draft.id || nameKey(r.name) === nameKey(draft.name)))
    throw new Error(`${draft.name} already exists`)
  write([...customRestaurants(), draft])
  return draft
}
export const approveRestaurant = (id: string) => write(customRestaurants().map(r => r.id === id ? { ...r, status: 'active' as const } : r))
export const removeRestaurant = (id: string) => write(customRestaurants().filter(r => r.id !== id))

const WORDS: Record<string, RegExp> = {
  burger: /burger|big mac|whopper|quarter pounder|double-double|baconator|mcdouble/i,
  sandwich: /sandwich/i, breakfast: /mcmuffin|biscuit|breakfast/i, sub: /\bsub\b|hoagie/i,
  wrap: /\b(wrap|crunchwrap|pita|shawarma|gyro)\b/i, burrito: /burrito(?! bowl)/i, taco: /\btacos?\b/i,
  hotdog: /hot ?dog|coney/i, fries: /\bfries\b|\btots\b/i, drink: /coffee|latte|\btea\b|drink|lemonade|soda/i,
  shake: /shake/i, bucket: /bucket/i, bowl: /bowl|tub/i, plate: /\bplate\b/i, salad: /salad|zalad/i,
  soup: /soup|chili\b/i, nachos: /nachos|chips/i, pizza: /pizza/i, nuggets: /nugget/i,
  tenders: /tender|strips|finger/i, chicken: /bone-?in|drumstick|fried chicken/i, wings: /wings?\b/i,
  sides: /curds|rangoon|egg roll|breadstick|side\b/i, dessert: /blizzard|custard|donut/i,
}

/** The food type named by the dish, limited to the ones shot from the given angle. */
export const inferFoodType = (dish: string, angle: Angle): string | undefined =>
  Object.keys(WORDS).find(type => ANGLE_BY_FOOD[type] === angle && WORDS[type].test(dish))

/** The packaging record for a restaurant's dish, or nothing when no food type fits. */
export function findPackaging(restaurant: string, dish: string, branch?:string): Item | undefined {
  const match = allRestaurants().find(r => r.status === 'active' && nameKey(r.name) === nameKey(restaurant) && (!r.reviewStyle?.branch?.trim() || (branch?.trim().toLowerCase()===r.reviewStyle.branch.trim().toLowerCase())))
  const words = dish.toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 3)
  const score = (item: Item) => words.filter(word => item.name.toLowerCase().includes(word)).length
  return match?.items
    .filter(item => Object.hasOwn(ANGLE_BY_FOOD, item.foodType) && WORDS[item.foodType]?.test(dish))
    .sort((a, b) => score(b) - score(a))[0]
}

// A local review record only. Write the new restaurant and its confirmed style together.
export function saveReviewedRestaurant(input: Restaurant, style: {version:1;branch:string;sourceNote:string;approvedReference:string;referenceNames:string[];style:string;researchPrompt?:string;styleInstruction?:string;profileRecordId?:string}) {
  const draft = parseNewRestaurant(JSON.stringify(input))
  if (!style.approvedReference || !style.style.trim()) throw new Error('Choose a reference and review its style first.')
  if (allRestaurants().some(r=>r.id===draft.id || nameKey(r.name)===nameKey(draft.name))) throw new Error('This restaurant already exists. Nothing was replaced.')
  // Refuse to overwrite malformed existing storage as though it were empty.
  const raw=localStorage.getItem(KEY)
  const prior:unknown=raw===null?[]:JSON.parse(raw)
  if (!Array.isArray(prior) || prior.some(r=>!r || typeof r.id!=='string' || !Array.isArray(r.items))) throw new Error('Existing restaurant data is unreadable. Nothing was replaced.')
  localStorage.setItem(KEY,JSON.stringify([...prior,{...draft,status:'active',reviewStyle:style}]))
}
