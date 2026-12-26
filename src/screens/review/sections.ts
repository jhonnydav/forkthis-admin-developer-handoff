import type { Asset } from '@/models/asset'
import type { ContentItem } from '@/models/content'
import type { MissingField } from '@/lib/contentValidation'
import { assetOf, imageProvenanceOf } from '@/lib/imageProvenance'
import { macroCheck } from '@/lib/nutritionCheck'

/** One read-only section of the review screen, with the short status the
 * rail shows beside its link. `note: null` means nothing needs a look. */
export type ReviewSectionDef = {
  slug: string
  title: string
  nav: string
  description: string
  note: string | null
  /** The note is something the approver should look at, not just a fact. */
  attention: boolean
}

const section = (
  slug: string,
  title: string,
  description: string,
  note: string | null = null,
  attention = false,
  nav = title,
): ReviewSectionDef => ({ slug, title, nav, description, note, attention })

/** Sections in reading order: summary · nutrition · recipe|order|details ·
 * image · checks. Restaurants carry no nutrition. */
export function reviewSectionsFor(item: ContentItem, assets: Asset[], missing: MissingField[]): ReviewSectionDef[] {
  const summary = section('summary', 'Summary', 'What it is, who sent it, and when.')

  const provenance = imageProvenanceOf(item, assets)
  const source = assetOf(item, assets)
  // A restaurant image is optional (admin-only), so its absence is a fact,
  // not a problem.
  const imageNote =
    provenance === 'none'
      ? { text: 'No image', attention: item.kind !== 'restaurant' }
      : source && !source.alt.trim()
        ? { text: 'Alt text missing', attention: true }
        : null
  const image = section(
    'image',
    'Image',
    'The picture, where it came from, and what was asked for.',
    imageNote?.text ?? null,
    imageNote?.attention ?? false,
  )

  const checks = section(
    'checks',
    'Checks',
    'What to look for before approving. None of this blocks approval.',
    missing.length > 0 ? `${missing.length} missing` : null,
    missing.length > 0,
  )

  if (item.kind === 'restaurant') {
    return [summary, section('details', 'Details', 'Where it is and when it is open.'), image, checks]
  }

  const p = item.payload
  const macrosOff = !item.parityUnknownNutrition?.length && [p.calories,p.protein,p.carbs,p.fat].every(Number.isFinite) && macroCheck(p.calories, p.protein, p.carbs, p.fat).tone === 'warn'
  const nutrition = section(
    'nutrition',
    'Nutrition',
    item.kind === 'hack' ? 'Per serving, and against the order it replaces.' : 'Per serving, as shown on the card.',
    macrosOff ? 'Macros off' : null,
    macrosOff,
  )

  const body =
    item.kind === 'recipe'
      ? section('recipe', 'Recipe', 'How long it takes, how hard it is, and how to make it.')
      : section('order', 'Order', 'What to ask for at the counter, and why it is the better order.')

  return [summary, nutrition, body, image, checks]
}
