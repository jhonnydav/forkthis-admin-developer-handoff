/**
 * The photo rulebook, applied before anything is sent to a model.
 *
 * A creator's wording is input data. It is read against the locked rules
 * (white background, the dish's camera, only the dish's ingredients, no
 * invented restaurant packaging) and any clash is shown to the creator first.
 * Nothing here calls a provider, so a conflict can never cost a generation.
 */

export const RULEBOOK_VERSION = 'photo_v1'

export type ConflictKind = 'background' | 'camera' | 'ingredient' | 'packaging'

export type Conflict = {
  kind: ConflictKind
  /** What was asked for, as found in the text. */
  found: string
  /** The plain-language explanation shown to the creator. */
  message: string
  /** Label of the button that keeps the compatible part of the idea. */
  keepLabel: string
  /** The idea with the conflicting part replaced by what the rules allow; null when there is no safe rewrite. */
  rewritten: string | null
}

const BACKGROUND = /\b(?:on|against|with|over)\s+(?:an?\s+|the\s+)?((?:dark|black|grey|gray|wooden|wood|marble|colou?red|blue|red|green|rustic|slate|concrete|stone)\s+(?:table|tabletop|background|backdrop|surface|counter|board|wall)|(?:black|dark|grey|gray|wooden|marble|colou?red)\s+(?:background|backdrop))/i

/** Replace a coloured surface with the white backdrop, keep the rest of the sentence. */
export function whiteBackground(text: string): string {
  const swapped = text.replace(BACKGROUND, 'on a white background')
  return swapped === text ? text : swapped
}

function sentenceCase(text: string): string {
  const trimmed = text.trim()
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : trimmed
}

export type DishFacts = {
  name: string
  /** Lower-cased ingredient or component names the dish contains. */
  ingredients: string[]
  /** The camera the preset fixes for this kind of dish, if it fixes one. */
  camera?: 'overhead' | 'eye_level'
  /** Ingredients the catalogue rule excludes whatever the recipe says. */
  excluded?: string[]
  /** True when an approved restaurant packaging reference exists. */
  hasPackagingReference?: boolean
}

const CAMERA_OVERHEAD = /\b(overhead|top[- ]down|from above|bird'?s[- ]eye|flat ?lay)\b/i
const CAMERA_EYE = /\b(eye[- ]level|side view|from the side|straight[- ]on|45[- ]degree|low angle)\b/i
const ADD_INGREDIENT = /\b(?:add|with|include|topped with|plus)\s+(?:some\s+|extra\s+|fresh\s+)?([a-z][a-z' -]{2,28}?)(?=[,.;]|\s+and\b|\s+on\b|$)/gi
const BOX = /\b(?:in|inside)\s+(?:the\s+)?([A-Za-z][A-Za-z' ]{1,24}?(?:'s)?)\s+(?:box|bag|wrapper|cup|container|packaging)\b/i

/** Common words that follow "with" or "add" but are not food. */
const NOT_FOOD = new Set(['dramatic lighting', 'soft lighting', 'natural light', 'shadows', 'steam', 'a white background', 'white background', 'a white bowl', 'white bowl', 'a smooth surface', 'smooth surface', 'less gloss', 'more contrast', 'good lighting', 'natural texture', 'warm light'])

/**
 * Everything in the text that the rules do not allow. An empty list means the
 * idea can go straight to the provider. A harmless line is never reported, so
 * only the part that clashes is shown.
 */
export function findConflicts(text: string, dish: DishFacts): Conflict[] {
  const found: Conflict[] = []
  const idea = text.trim()
  if (!idea) return found

  const background = idea.match(BACKGROUND)
  if (background) {
    const rewritten = whiteBackground(idea)
    found.push({
      kind: 'background',
      found: background[1],
      message: 'App photos use white backgrounds. Keep the rest of your idea on white?',
      keepLabel: 'Use white background',
      rewritten: sentenceCase(rewritten),
    })
  }

  const wantsOverhead = CAMERA_OVERHEAD.test(idea)
  const wantsEye = CAMERA_EYE.test(idea)
  if (dish.camera === 'eye_level' && wantsOverhead) {
    found.push({
      kind: 'camera',
      found: idea.match(CAMERA_OVERHEAD)?.[0] ?? 'overhead',
      message: `${dish.name || 'This dish'} is shot at eye level so the packaging reads. Overhead is not available for this kind of dish.`,
      keepLabel: 'Keep eye level',
      rewritten: sentenceCase(idea.replace(CAMERA_OVERHEAD, 'at eye level')),
    })
  } else if (dish.camera === 'overhead' && wantsEye) {
    found.push({
      kind: 'camera',
      found: idea.match(CAMERA_EYE)?.[0] ?? 'eye level',
      message: `${dish.name || 'This dish'} is shot from above. A side view is not available for this kind of dish.`,
      keepLabel: 'Keep overhead',
      rewritten: sentenceCase(idea.replace(CAMERA_EYE, 'from above')),
    })
  }

  const known = new Set(dish.ingredients.map(entry => entry.toLowerCase()))
  const excluded = new Set((dish.excluded ?? []).map(entry => entry.toLowerCase()))
  for (const match of idea.matchAll(ADD_INGREDIENT)) {
    const item = match[1].trim().toLowerCase()
    if (NOT_FOOD.has(item) || /\b(light|lighting|background|backdrop|bowl|plate|table|surface|angle|shadow|contrast|gloss|texture|crop|focus)\b/.test(item)) continue
    const inDish = [...known].some(entry => entry.includes(item) || item.includes(entry))
    if (inDish) continue
    const blocked = [...excluded].some(entry => item.includes(entry))
    found.push({
      kind: 'ingredient',
      found: item,
      message: blocked
        ? `${item[0].toUpperCase()}${item.slice(1)} is excluded from this dish by the catalogue rules. Changing the recipe would not override that.`
        : `${item[0].toUpperCase()}${item.slice(1)} is not in this dish. A photo can only show what the recipe contains.`,
      keepLabel: blocked ? 'Keep ingredients' : 'Keep the dish ingredients',
      rewritten: sentenceCase(idea.replace(match[0], '').replace(/\s{2,}/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/[,;]\s*$/, '').trim()),
    })
  }

  const box = idea.match(BOX)
  if (box && !dish.hasPackagingReference) {
    found.push({
      kind: 'packaging',
      found: box[0],
      message: 'There is no approved reference for that restaurant’s packaging, so it can’t be drawn. Clear packaging can be used instead.',
      keepLabel: 'Use clear packaging',
      rewritten: sentenceCase(idea.replace(BOX, 'in clear takeaway packaging')),
    })
  }
  return found
}

/** Apply the kept part of every conflict, in order, to get a compliant idea. */
export function resolveConflicts(text: string, conflicts: readonly Conflict[]): string {
  return conflicts.reduce((current, conflict) => {
    if (conflict.kind === 'background') return whiteBackground(current)
    if (conflict.kind === 'camera') return conflict.rewritten ?? current
    if (conflict.kind === 'packaging') return current.replace(BOX, 'in clear takeaway packaging')
    return current.replace(new RegExp(`(?:,\\s*)?\\b(?:add|with|include|topped with|plus)\\s+(?:some\\s+|extra\\s+|fresh\\s+)?${conflict.found.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '').replace(/\s{2,}/g, ' ').trim()
  }, text)
}

export type PhotoBrief = {
  mode: 'generate' | 'edit'
  contentType: 'recipe' | 'fast_hack'
  rulebookVersion: string
  food: { name: string; visible: string[]; omit: string[] }
  camera: 'overhead' | 'eye_level'
  vessel: { type: 'plate' | 'bowl' | 'clear_takeaway' | 'restaurant_box'; foodInside: boolean }
  canvas: { background: 'white'; cropPreset: 'app_card' }
  preferences: string[]
  variant: string
  referenceAssetIds: string[]
  parentImageVersionId: string | null
}

/** Reject a brief that would break a locked rule before any provider sees it. */
export function validateBrief(brief: PhotoBrief): string[] {
  const problems: string[] = []
  if (!brief.food.name.trim()) problems.push('The dish needs a name.')
  if (brief.canvas.background !== 'white') problems.push('The background must be white.')
  if (brief.canvas.cropPreset !== 'app_card') problems.push('The crop must be the app card.')
  if (brief.vessel.type === 'clear_takeaway' && !brief.vessel.foodInside) problems.push('Food must sit inside clear packaging.')
  if (brief.vessel.type === 'restaurant_box' && brief.referenceAssetIds.length === 0) problems.push('Restaurant packaging needs an approved reference.')
  if (brief.mode === 'edit' && !brief.parentImageVersionId) problems.push('An edit needs the photo it changes.')
  if (brief.rulebookVersion !== RULEBOOK_VERSION) problems.push('This brief uses an old rulebook.')
  return problems
}

/** Four fixed styling differences: the dish, angle, packaging and crop stay the same across the set. */
export const SLOT_VARIANTS = ['natural light', 'crust texture', 'steam and freshness', 'tighter crop'] as const
