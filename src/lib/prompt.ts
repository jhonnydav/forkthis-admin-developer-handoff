import policy from "../../prompt-system/plating-policy.json"
import type { TemplateId } from '@/models/asset'

/**
 * Prompt composition.
 *
 * `AI-IMAGERY.md` owns the templates; this module owns filling their slots.
 * That document is explicit — *"Do not rewrite the house style or add
 * free-form styling language"* — so every line below except the bracketed
 * slots is fixed, and the UI renders the composed prompt read-only. The
 * house style is a FR-38 deliverable the client accepted; it is not a
 * text field.
 */

/** Bowls and flat-lays are shot overhead, plated dishes at 45°. The camera
 * line is *selected* by vessel, never typed. */
export type Vessel = 'bowl' | 'plate'

const CAMERA: Record<Vessel, string> = {
  bowl: 'direct overhead 90-degree view for bowls and flat-lays',
  plate: '45-degree three-quarter view for plated dishes',
}

export type DishSlots = {
  dish: string
  components: string
  vessel: Vessel
}

export type RestaurantSlots = {
  cuisine: string
}

/** The recipe template, transcribed from `AI-IMAGERY.md` §"Prompt template".
 * Fast hacks use it unchanged — a hack is a dish — differing only in how the
 * `dish` slot is filled (see `substituteBrand`). */
function dishPrompt({ dish, components, vessel }: DishSlots): string {
  return [
    'Use case: photorealistic-natural',
    'Asset type: nutrition app recipe photography',
    `Primary request: Create a realistic food photograph of ${dish}.`,
    `Subject: one honest single-serving portion containing ${components}, with the main portion arranged naturally in one ${vessel === 'bowl' ? 'matte warm-white ceramic bowl' : 'matte warm-white ceramic plate'}.`,
    'Style/medium: natural editorial food photography, credible home-cooked texture, not commercial advertising.',
    'Composition/framing: native 4:3 landscape; subject centered and fills 60-70% of frame; generous breathing room; composition must survive center crops to 1:1 and 16:9.',
    `Camera: ${vessel !== "bowl" && /\b(shawarma|gyros?|wraps?|burgers?|sandwich(?:es)?|burritos?|subs?)\b/i.test(dish) ? policy.horizontal : CAMERA[vessel]}.`,
    'Lighting/mood: soft diffuse neutral light; no harsh shadows.',
    'Scene/backdrop: ' + policy.studioLight,
    'Depth of field: gentle; the whole dish is sharp and only the background softly recedes.',
    policy.plating,
    'Constraints: one main portion; honest portion sizing; physically plausible food; no text or numerals.',
    'Avoid: hands, faces, people, logos, brand marks, cutlery in action, scattered ingredients, stacked props, garnish drama, steam, black slate, marble, dark moody boards, extreme macro, dramatic low angle, shallow bokeh, flash, rim light, hard highlights, hyper-glossy AI sheen, or watermark.',
  ].join('\n')
}

/** Proposed as an amendment to `AI-IMAGERY.md` §7.2 — a restaurant is not a
 * dish, so the recipe template does not apply. Same shape, same voice. */
function restaurantPrompt({ cuisine }: RestaurantSlots): string {
  return [
    'Use case: photorealistic-natural',
    'Asset type: nutrition app restaurant context photography',
    `Primary request: Create a realistic interior photograph of a ${cuisine} fast-casual restaurant.`,
    'Subject: an unoccupied counter or seating area conveying the category, with no identifying detail.',
    'Style/medium: natural editorial photography, credible everyday space, not commercial advertising.',
    'Composition/framing: native 4:3 landscape; generous breathing room; composition must survive center crops to 1:1 and 16:9.',
    'Camera: eye-level, straight-on.',
    'Lighting/mood: soft daylight from one side with gentle falloff; calm and warm.',
    'Depth of field: gentle; the space is legible and only the far background softly recedes.',
    'Constraints: no people, no signage, no menu boards, no branded packaging, no text or numerals.',
    'Avoid: logos, brand marks, faces, crowds, food close-ups, night scenes, neon, dramatic angles, flash, hyper-glossy AI sheen, or watermark.',
  ].join('\n')
}

/** Proposed amendment to `AI-IMAGERY.md` (IMAGE-GENERATION-SPEC §19.4).
 * A reference controls subject and arrangement only — the house style still
 * wins — so this is appended rather than woven into the template, and only
 * when a reference exists, which keeps every existing prompt byte-identical. */
export const REFERENCE_LINE =
  'Reference images: use only for subject and arrangement; keep the lighting, backdrop, camera and props specified above.'

export type PromptInput = (
  | { template: 'recipe' | 'hack'; slots: DishSlots }
  | { template: 'restaurant'; slots: RestaurantSlots }
) & { references?: number }

export function composePrompt(input: PromptInput): string {
  const base = input.template === 'restaurant'
    ? restaurantPrompt(input.slots)
    : dishPrompt(input.slots)
  return (input.references ?? 0) > 0 ? `${base}\n${REFERENCE_LINE}` : base
}

/**
 * Replace a restaurant's name with its cuisine in the subject text.
 *
 * The Avoid list already bars logos and brand marks from the *image*. This
 * bars the brand from the *request*, which is a separate exposure: asking a
 * model to depict a named company's product is a claim about food nobody
 * photographed, and PRD Q-16 records that these chains were cited as style
 * references and are not confirmed as covered restaurants.
 *
 * Returns what was replaced as well as the result, because the panel shows
 * the substitution struck through beside the new text. Silently rewriting
 * someone's prompt is its own kind of lie — and the editor needs to see what
 * was actually asked in order to run the fidelity check.
 */
export function substituteBrand(
  subject: string,
  brandNames: string[],
  cuisine: string,
): { text: string; replaced: string[] } {
  const replaced: string[] = []
  let text = subject
  // Longest first, so "Panera Bread" is not half-matched by "Panera".
  for (const name of [...brandNames].sort((a, b) => b.length - a.length)) {
    if (!name) continue
    const pattern = new RegExp(escapeRegExp(name), 'gi')
    if (pattern.test(text)) {
      replaced.push(name)
      text = text.replace(pattern, descriptorFor(cuisine))
    }
  }
  return { text: tidy(text), replaced }
}

/** "Fast Food" → "fast-casual", "Mexican" → "Mexican fast-casual". The
 * cuisine carries the category; the brand carried the identity, and the
 * identity is what must not survive. */
function descriptorFor(cuisine: string): string {
  const c = cuisine.trim()
  if (!c || /unspecified/i.test(c)) return 'fast-casual'
  if (/fast food/i.test(c)) return 'fast-casual'
  return `${c} fast-casual`
}

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Substitution can leave doubled spaces or a leading separator behind. */
const tidy = (s: string): string => s.replace(/\s{2,}/g, ' ').replace(/^[\s,–-]+/, '').trim()

/**
 * Guard used by the store and asserted by tests: no brand name may reach a
 * provider. This is the check that makes the rule above enforceable rather
 * than merely intended.
 */
export function containsBrand(prompt: string, brandNames: string[]): string | null {
  for (const name of brandNames) {
    if (name && new RegExp(escapeRegExp(name), 'i').test(prompt)) return name
  }
  return null
}

/** The house-style lines every dish prompt must carry, verbatim. Exported so
 * a test can assert the template was not quietly reworded. */
export const HOUSE_STYLE_MARKERS = [
  'Style/medium: natural editorial food photography, credible home-cooked texture, not commercial advertising.',
  'Lighting/mood: soft diffuse neutral light; no harsh shadows.',
  'Scene/backdrop: ' + policy.studioLight,
]

export const TEMPLATE_FOR_KIND: Record<'recipe' | 'hack' | 'restaurant', TemplateId> = {
  recipe: 'recipe',
  hack: 'hack',
  restaurant: 'restaurant',
}
