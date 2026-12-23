import { ANGLE_BY_FOOD, buildPrompt } from './promptSystem/buildPrompt'
import { findPackaging, inferFoodType } from './promptSystem/restaurantStore'

export type FoodAngle = 'eye_level_0deg' | 'overhead_90deg'
export type BriefKind = 'recipe' | 'fast_hack'
type Missing = 'dish' | 'form' | 'ingredients'
type Input = { kind: BriefKind; text: string; restaurant?: string; presetAngle?: FoodAngle; answers?: Partial<Record<Missing, string>> }
export type VisualBrief = {
  kind: BriefKind; dish: string; visibleDetails: string; cameraAngle: FoodAngle;
  restaurant?: string; background: '#CDCDCD'; foodType?: string; packaging?: string; vessel: 'plain_dishware' | 'clear_unbranded_packaging';
}
type Result = { question: string; missing: Missing } | { brief: VisualBrief }
const formQuestion = 'How is it served: a sandwich, burger or wrap, or in a bowl or on a plate?'
const dishQuestion = 'What dish should the photo show?'
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, 1800)
const OVERHEAD = /\b(bowls?|plates?|soups?|salads?|stews?|pastas?|oats|oatmeal|yogurt|pizzas?|ramekin|nachos|nuggets|tenders|wings)\b/i
const EYE = /\b(sandwich(?:es)?|(?:cheese|ham|veggie)?burgers?|wraps?|crunchwrap|burritos?(?! bowl)|tacos?|subs?|hoagies?|hot ?dogs?|fries|milkshakes?|shakes?|big mac|whopper)\b/i
const ambiguous = /^(?:something|food|a dish|a recipe|a fast hack|lunch|dinner|breakfast|meal|image|photo|make|surprise me)(?:\s*(?:please|for me))?[.!?]*$/i
export function resolveBrief(input: Input): Result {
  const raw = normalize(input.answers?.dish || input.text)
  const [title, ...parts] = raw.split(/\s+[—–]\s+|:\s+/)
  const dish = normalize(title.replace(/^(?:(?:please )?(?:create|generate|make|show me|shoot|photograph)\s+(?:(?:a|an|the)\s+)?(?:(?:food\s+)?(?:photo|image|picture)\s+of\s+)?|(?:a|an)\s+)/i, '')).replace(/[.!?]+$/, '')
  if (!dish || ambiguous.test(dish) || /^(?:a |the )?(?:photo|picture|image) of$/i.test(dish)) return { missing: 'dish', question: dishQuestion }
  const crop = normalize(input.answers?.form ?? '')
  const namedOverhead = OVERHEAD.test(dish), namedEye = EYE.test(dish)
  const form = crop || (namedOverhead || namedEye ? dish : raw)
  const side = EYE.test(form), above = OVERHEAD.test(form)
  const restaurant = input.kind === 'fast_hack' ? normalize(input.restaurant || '') || undefined : undefined
  const item = restaurant ? findPackaging(restaurant, crop ? `${dish} ${crop}` : dish) : undefined
  const cameraAngle: FoodAngle | undefined = item
    ? (ANGLE_BY_FOOD[item.foodType] === 'horizontal' ? 'eye_level_0deg' : 'overhead_90deg')
    : side && above ? input.presetAngle : side ? 'eye_level_0deg' : above ? 'overhead_90deg' : input.presetAngle
  if (!cameraAngle) return { missing: 'form', question: formQuestion }
  const details = normalize([parts.join(' — '), input.answers?.ingredients].filter(Boolean).join(' — '))
  if (!details && /^(?:custom|house|signature|loaded|special)\s+(?:(?:chicken|beef|veggie)\s+)?(?:bowl|sandwich|burger|salad|wrap|plate|soup)$/i.test(dish))
    return { missing: 'ingredients', question: 'Which ingredients or changes should be visible in the photo?' }
  return { brief: {
    kind: input.kind, dish: dish.slice(0, 120), visibleDetails: details,
    restaurant, foodType: item?.foodType ?? inferFoodType(form, cameraAngle === 'eye_level_0deg' ? 'horizontal' : 'overhead'), packaging: item?.packaging,
    cameraAngle, background: '#CDCDCD',
    vessel: input.kind === 'recipe' ? 'plain_dishware' : 'clear_unbranded_packaging',
  } }
}

const VARIANTS = ['Balanced hero crop', 'Slightly tighter crop', 'More breathing room', 'Softer shadow and natural arrangement']
const PAPER = 'sits on an opened sheet of plain white greaseproof paper'
const BOWL = 'plain round takeout bowl, lid removed'
const TRAY = 'plain paper-lined takeout tray'
const FALLBACK: Record<string, string> = {
  fries: 'plain white paperboard fry carton', drink: 'plain clear plastic cup with a flat lid',
  shake: 'plain clear plastic cup with a domed lid', bucket: 'plain white paper bucket',
  bowl: BOWL, salad: BOWL, soup: BOWL, dessert: 'plain paper cup', pizza: 'open plain corrugated pizza box',
  plate: 'plain moulded-fibre takeout tray', nachos: TRAY, nuggets: TRAY, tenders: TRAY, chicken: TRAY, wings: TRAY, sides: TRAY,
}

export function compileStudioPrompt(brief: VisualBrief, option = 0): string {
  const eye = brief.cameraAngle === 'eye_level_0deg'
  const foodType = brief.foodType
    ?? inferFoodType(`${brief.dish} ${brief.visibleDetails.split(/[,;.]/)[0]}`, eye ? 'horizontal' : 'overhead')
    ?? (eye ? 'burger' : 'bowl')
  const prompt = buildPrompt({
    dish: brief.dish,
    ingredients: [brief.visibleDetails || 'Only ingredients explicit in the dish name; no speculative extras'],
    foodType,
    packaging: brief.kind === 'fast_hack' ? brief.packaging ?? FALLBACK[foodType] ?? PAPER : undefined,
  })
  return `${prompt}\n\nComposition option: ${VARIANTS[((option % VARIANTS.length) + VARIANTS.length) % VARIANTS.length]}. Keep camera, food and packaging fixed.`
}

export function editConstraintMessage(instruction: string): string | undefined {
  if (/(?:white|black|dark|colored|coloured|marble|wood(?:en)?)\s+(?:background|backdrop|surface)|(?:change|switch).{0,25}(?:camera|angle|packaging|vessel)|\b(?:overhead|eye.level|from above|side view)\b/i.test(instruction))
    return 'Keep the grey background, camera angle and packaging. Try a lighting or crop change instead.'
}
