import type { ContentKind } from '@/models/content'

/** Shared vocabulary for the content editor's pieces: which sections a kind
 * has, which validation keys live in each, and how a key finds its field. */

export type SectionDef = {
  slug: string
  title: string
  /** Shorter label for the section rail. */
  nav: string
  description: string
  /** Validation keys (see `missingFieldEntries`) whose fields sit here. */
  keys: string[]
}

/** What the editor knows about every field while rendering. */
export type FieldState = {
  /** Keys that must be filled before this item can publish. */
  required: Set<string>
  /** Keys currently missing. */
  missing: Set<string>
  /** True only after a blocked Submit/Publish — validation never fires on
   * keystroke, so nothing is red while someone is still drafting. */
  showMissing: boolean
}

export const NEEDED = 'Needed before publishing'

export const isFlagged = (fs: FieldState, key: string): boolean => fs.showMissing && fs.missing.has(key)

/** Singular, lower-case — "New recipe", "Delete this fast hack". */
export const KIND_NOUN: Record<ContentKind, string> = {
  recipe: 'recipe',
  hack: 'fast hack',
  restaurant: 'restaurant',
}

export const fieldId = (key: string) => `field-${key}`
export const sectionId = (slug: string) => `section-${slug}`

const BASICS_KEYS = ['title', 'category', 'restaurant', 'description', 'name', 'cuisine', 'location', 'hours']

export function sectionsFor(kind: ContentKind): SectionDef[] {
  const basics: SectionDef = {
    slug: 'basics',
    title: 'Basics',
    nav: 'Basics',
    description: kind === 'restaurant' ? 'Where it is and when it is open.' : 'What people see first in the app.',
    keys: BASICS_KEYS,
  }
  const image: SectionDef = {
    slug: 'image',
    title: 'Image',
    nav: 'Image',
    description:
      kind === 'restaurant' ? 'Optional. Shown in this console’s tables only.' : 'Shown on the card, in the house style.',
    keys: ['image'],
  }
  if (kind === 'restaurant') return [basics, image]

  const nutrition: SectionDef = {
    slug: 'nutrition',
    title: 'Nutrition',
    nav: 'Nutrition',
    description: 'Per serving. Shown on the card and used for goal fit.',
    keys: ['calories', 'protein', 'carbs', 'fat'],
  }
  if (kind === 'recipe') {
    return [
      basics,
      image,
      nutrition,
      {
        slug: 'recipe',
        title: 'Recipe',
        nav: 'Recipe',
        description: 'How long it takes, how hard it is, and how to make it.',
        keys: ['time', 'difficulty', 'ingredients', 'steps'],
      },
    ]
  }
  return [
    basics,
    image,
    nutrition,
    {
      slug: 'order',
      title: 'Order',
      nav: 'Order',
      description: 'What to ask for at the counter, and why it is the better order.',
      keys: ['orderScript', 'proTip', 'whyItWorks', 'goalBenefits'],
    },
    {
      slug: 'comparison',
      title: 'Compared with the usual order',
      nav: 'Comparison',
      description: 'The order this hack replaces — the card shows the difference.',
      keys: [],
    },
  ]
}

/** Scroll a field into view and focus its first control. `false` when the
 * field is not on the page. */
export function focusField(key: string): boolean {
  const el = document.getElementById(fieldId(key))
  if (!el) return false
  // jsdom has no scrollIntoView; browsers all do.
  el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  el.querySelector<HTMLElement>('input, textarea, select, button')?.focus({ preventScroll: true })
  return true
}

export function scrollToSection(slug: string): void {
  document.getElementById(sectionId(slug))?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}
