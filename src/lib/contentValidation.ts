import type { ContentItem } from '@/models/content'

/**
 * §7 A-05: "Validation fires on submit-for-review, not on keystroke — a
 * draft is allowed to be incomplete; that is what draft means." So this is
 * called only when the submit action is about to fire (to list what's
 * missing beside it), never on every keystroke while typing a draft.
 *
 * Two layers, with one owner per field:
 *
 * - **Structural** rules are always on. A recipe without steps or a hack
 *   without an order script is not an incomplete item, it is not that kind
 *   of item at all — no setting should be able to wave those through.
 * - **Policy** rules come from Settings' `requiredForPublish` (A-15). These
 *   are the fields an editorial team can reasonably argue about, and the
 *   setting is genuinely in charge of them: remove one and it stops being
 *   required.
 *
 * The required list is passed in rather than read from the settings store,
 * so this stays pure and testable against an explicit policy.
 */

type PolicyField = {
  label: string
  /** `null` when the field does not exist on this kind, so it is skipped
   * rather than reported missing — a restaurant has no calorie count, and
   * demanding one would make restaurants unpublishable. */
  filled: (item: ContentItem) => boolean | null
}

const text = (v: string | undefined) => (v ?? '').trim().length > 0

/** The fields `requiredForPublish` understands. Anything else in the setting
 * is inert — `unknownPolicyFields` surfaces it in Settings rather than
 * letting a typo silently weaken the gate. */
export const POLICY_FIELDS: Record<string, PolicyField> = {
  title: {
    label: 'Title',
    filled: (i) => (i.kind === 'restaurant' ? null : text(i.payload.title)),
  },
  description: {
    label: 'Description',
    filled: (i) => (i.kind === 'restaurant' ? null : text(i.payload.description)),
  },
  image: {
    label: 'Image',
    filled: (i) => (i.kind === 'restaurant' ? null : text(i.payload.image)),
  },
  calories: {
    label: 'Calories',
    filled: (i) => (i.kind === 'restaurant' ? null : i.payload.calories > 0),
  },
  protein: {
    label: 'Protein',
    filled: (i) => (i.kind === 'restaurant' ? null : i.payload.protein > 0),
  },
  carbs: {
    label: 'Carbs',
    filled: (i) => (i.kind === 'restaurant' ? null : i.payload.carbs > 0),
  },
  fat: {
    label: 'Fat',
    filled: (i) => (i.kind === 'restaurant' ? null : i.payload.fat > 0),
  },
  category: {
    label: 'Category',
    filled: (i) => (i.kind === 'restaurant' ? null : text(i.payload.category)),
  },
}

export const KNOWN_POLICY_FIELDS = Object.keys(POLICY_FIELDS)

/** Entries in `requiredForPublish` that nothing knows how to check. */
export const unknownPolicyFields = (required: string[]): string[] =>
  required.filter((f) => !POLICY_FIELDS[f])

/** One missing requirement, keyed so the editor can point at its field. */
export type MissingField = { key: string; label: string }

type Payload<K extends ContentItem['kind']> = Extract<ContentItem, { kind: K }>['payload']
type StructuralCheck<K extends ContentItem['kind']> = MissingField & { filled: (p: Payload<K>) => boolean }

/**
 * Structural requirements — intrinsic to the kind, never configurable. One
 * list per kind, in the order they are reported, so `structuralMissing`,
 * `requiredKeysFor` and the read-only "Always required" list in Settings
 * cannot drift apart.
 */
const STRUCTURAL_CHECKS: { [K in ContentItem['kind']]: StructuralCheck<K>[] } = {
  recipe: [
    { key: 'time', label: 'Time', filled: (p) => text(p.time) },
    { key: 'difficulty', label: 'Difficulty', filled: (p) => text(p.difficulty) },
    { key: 'ingredients', label: 'At least one ingredient', filled: (p) => p.ingredients.some(item => item.trim().length > 0) },
    { key: 'steps', label: 'At least one step', filled: (p) => p.steps.some(item => item.trim().length > 0) },
  ],
  hack: [
    { key: 'restaurant', label: 'Restaurant', filled: (p) => text(p.restaurant) },
    { key: 'orderScript', label: 'At least one order-script line', filled: (p) => p.orderScript.length > 0 },
    { key: 'proTip', label: 'Pro tip', filled: (p) => text(p.proTip) },
    { key: 'whyItWorks', label: 'At least one "why it works" point', filled: (p) => p.whyItWorks.length > 0 },
  ],
  restaurant: [
    { key: 'name', label: 'Name', filled: (p) => text(p.name) },
    { key: 'location', label: 'Location', filled: (p) => text(p.location) },
    { key: 'cuisine', label: 'Cuisine', filled: (p) => text(p.cuisine) },
    { key: 'hours', label: 'Hours', filled: (p) => text(p.hours) },
  ],
}

/** The structural rules per kind, key + label only — what Settings lists as
 * "Always required". */
export const STRUCTURAL_RULES: Record<ContentItem['kind'], MissingField[]> = {
  recipe: STRUCTURAL_CHECKS.recipe.map(({ key, label }) => ({ key, label })),
  hack: STRUCTURAL_CHECKS.hack.map(({ key, label }) => ({ key, label })),
  restaurant: STRUCTURAL_CHECKS.restaurant.map(({ key, label }) => ({ key, label })),
}

function structuralMissing(item: ContentItem): MissingField[] {
  const failed = <K extends ContentItem['kind']>(checks: StructuralCheck<K>[], p: Payload<K>): MissingField[] =>
    checks.filter((c) => !c.filled(p)).map(({ key, label }) => ({ key, label }))
  if (item.kind === 'recipe') return failed(STRUCTURAL_CHECKS.recipe, item.payload)
  if (item.kind === 'hack') return failed(STRUCTURAL_CHECKS.hack, item.payload)
  return failed(STRUCTURAL_CHECKS.restaurant, item.payload)
}

/** Keys of the structural rules per kind — always required to publish. */
const STRUCTURAL_KEYS = (kind: ContentItem['kind']): string[] => STRUCTURAL_RULES[kind].map((r) => r.key)

const DEFAULT_REQUIRED = ['title', 'description', 'image']

/**
 * The same list as `missingFieldsFor`, in the same order, with a stable key
 * per entry: the policy key (`title`, `calories`, …) or the structural one
 * (`time`, `orderScript`, …).
 *
 * @param required Settings' `requiredForPublish`. Defaults to the common
 * three so a caller without settings to hand still gets a sane gate rather
 * than an accidentally permissive one.
 */
export function missingFieldEntries(item: ContentItem, required: string[] = DEFAULT_REQUIRED): MissingField[] {
  const policy: MissingField[] = []
  for (const field of required) {
    const spec = POLICY_FIELDS[field]
    if (!spec) continue // unknown — reported in Settings, not enforced here
    const ok = spec.filled(item)
    if (ok === false) policy.push({ key: field, label: spec.label })
  }
  // Policy first: these are the fields most drafts are actually missing.
  return [...policy, ...structuralMissing(item)]
}

export function missingFieldsFor(item: ContentItem, required: string[] = DEFAULT_REQUIRED): string[] {
  return missingFieldEntries(item, required).map((e) => e.label)
}

/** Every key that must be filled before this item can publish, filled or
 * not — what the editor marks "Required to publish". */
export function requiredKeysFor(item: ContentItem, required: string[] = DEFAULT_REQUIRED): Set<string> {
  const keys = required.filter((f) => POLICY_FIELDS[f] && POLICY_FIELDS[f].filled(item) !== null)
  return new Set([...keys, ...STRUCTURAL_KEYS(item.kind)])
}
