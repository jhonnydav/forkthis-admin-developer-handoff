import { BRAND_NAMES } from '@/lib/generationSlots'

type Preset = { name: string; packaging: string; structure: string; exclusions: string[]; references?: string[] }

export const STUDIO_PRESETS: Preset[] = [
  { name: 'Chick-fil-A', packaging: 'Plain white paper wrap or unbranded paperboard tray', structure: 'Show the chicken cutlet or tenders clearly', exclusions: ['printed paper', 'branded dipping cups'] },
  { name: 'Taco Bell', packaging: 'Plain parchment or unbranded white paperboard', structure: 'Show the filling clearly inside each shell or tortilla', exclusions: ['printed wrappers', 'purple packaging'] },
  { name: "McDonald's", packaging: 'Unbranded kraft clamshell or plain white paper wrap', structure: 'Keep the patty layers visible and distinct', exclusions: ['yellow checkerboard paper', 'red cartons'] },
  { name: 'Chipotle', packaging: 'Unbranded natural fibre bowl, or plain silver foil for a wrapped item', structure: 'Keep protein centrally visible above the base', exclusions: ['foil logos', 'printed bowl rims'] },
  { name: "Jersey Mike's", packaging: 'Plain unbranded white deli paper', structure: 'Arrange visible protein layers in the sandwich cross-section', exclusions: ['striped paper', 'printed wrappers'] },
  { name: "Wendy's", packaging: 'Plain unbranded paper wrap or cardboard tray', structure: 'Keep the beef patty and its edges visible', exclusions: ['red cartons', 'printed liners'] },
  { name: "Raising Cane's", packaging: 'Plain unbranded white clamshell with no dinnerware', structure: 'Separate the chicken tenders so each one reads clearly', exclusions: ['red script', 'branded sauce lids'] },
  { name: "Arby's", packaging: 'Unbranded paper wrap or plain cardboard box', structure: 'Make the sliced protein layers visually distinct', exclusions: ['printed foil', 'red marks'] },
  { name: 'Panda Express', packaging: 'Plain unbranded white takeout container', structure: 'Give the protein the clearest visual space', exclusions: ['red lettering', 'patterned bowls'] },
  { name: 'Five Guys', packaging: 'Plain silver foil or unbranded white paper', structure: 'Keep the patties and stacked layers visible', exclusions: ['red checkerboard paper', 'printed cups'] },
  { name: 'In-N-Out Burger', packaging: 'Open unbranded wax paper fold-box', structure: 'Keep toasted bun and layered patties visible', exclusions: ['printed wax paper', 'palm tree graphics'] },
  { name: 'Subway', packaging: 'Plain deli-paper liner in an unmarked display tray', structure: 'Keep the sub cross-section and vegetable layers readable', exclusions: ['green lettering', 'branded wrappers'] },
  { name: "Jimmy John's", packaging: 'Open plain deli paper cradle', structure: 'Keep lettuce wrap edges and sliced filling visible', exclusions: ['printed paper', 'labels'] },
  { name: 'Popeyes', packaging: 'Plain unbranded white paper box or wrap', structure: 'Show the fried chicken as the main subject', exclusions: ['orange cartons', 'printed wrappers'] },
]

export type StudioPromptInput = {
  mealType: 'fast-hack' | 'recipe'
  form: 'bowl' | 'tall' | 'pizza'
  pizzaAngle: 'overhead' | 'side'
  name: string
  count: string
  modifications: string[]
  sauces: string
  visibleIngredients?: string
  exclusions?: string
  preset: string
  /** A recipe can deliberately use a restaurant's packaging style. */
  useRestaurantStyle?: boolean
  fixes: string[]
  fixNote: string
}

export const PURE_WHITE_CODE = '#' + 'FFFFFF'
export const BASE_NEGATIVES = ['text', 'logo', 'watermark', 'branded packaging', 'gray floor', 'horizon line', 'harsh or long cast shadows', 'gradient', 'vignette', 'props', 'decorative garnishes'] as const
const CONFIG_KEY = 'forkthis-admin:studio-presets:v1'
export type StudioPresetEdits = { global?: string; byName?: Record<string, { packaging?: string; structure?: string; exclusions?: string[]; references?: string[] }> }
export function studioPresetEdits(): StudioPresetEdits {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value as StudioPresetEdits : {}
  } catch { return {} }
}
export function saveStudioPresetEdits(edits: StudioPresetEdits) {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(edits)); return true } catch { return false }
}
export function activeStudioPresets() {
  const edits = studioPresetEdits()
  return STUDIO_PRESETS.map(p => ({ ...p, ...edits.byName?.[p.name] }))
}
const aliases = [...new Set([...BRAND_NAMES, ...STUDIO_PRESETS.map(p => p.name)])].filter(n => n.trim().length > 2).sort((a,b) => b.length-a.length)
function clean(text: string) {
  let value = text.replace(/[’‘]/g, "'").replace(/[‐‑–—]/g, '-')
  for (const name of aliases) {
    const escaped = name.replace(/[’‘]/g, "'").replace(/[‐‑–—]/g, '-').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    value = value.replace(new RegExp(escaped + "(?:'s)?", 'gi'), '')
  }
  return value.replace(/\s{2,}/g, ' ').trim()
}
export const studioPresetKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function studioFormFor(name: string): StudioPromptInput['form'] {
  if (/pizza|flatbread|calzone/i.test(name)) return 'pizza'
  return /burger|sandwich|wrap|submarine|stack|crunchy taco|sub\b/i.test(name) ? 'tall' : 'bowl'
}

export function compileStudioPrompt(input: StudioPromptInput) {
  const fast = input.mealType === 'fast-hack' || input.useRestaurantStyle === true
  const camera = input.form === 'tall' ? 'side' : input.form === 'pizza' ? input.pizzaAngle : 'overhead'
  const preset = fast ? activeStudioPresets().find(p => studioPresetKey(p.name) === studioPresetKey(input.preset)) : undefined
  const fixes = input.fixes.join(' ').toLowerCase()
  const cameraText = camera === 'side' ? 'strict eye-level side view at 0 degrees, never elevated or overhead' : '90-degree bird’s-eye overhead, sharp edge to edge'
  const packaging = fast
    ? input.form === 'pizza' ? 'open plain unbranded kraft pizza box' : preset?.packaging ?? 'plain unbranded wrap, foil liner, or cardboard only'
    : 'simple white ceramic dinnerware with at most two minimal culinary garnishes'
  const guardrails = ['commercial food photography', `seamless absolute white ${PURE_WHITE_CODE} background`, 'neutral bright front lighting with a subtle grounded contact shadow near the vessel', cameraText, packaging, 'primary protein visibly dominant where applicable']
  const corrections = [
    /white|background/.test(fixes) && `Priority: solid ${PURE_WHITE_CODE} edge to edge; keep contact shadows away from the outer frame`,
    /side/.test(fixes) && camera === 'side' && 'Priority: strict 0-degree side profile',
    /plate/.test(fixes) && fast && 'Priority: no plate under packaging',
    /logo|text|pepper/.test(fixes) && 'Priority: remove all printed marks, text, and stray specks',
    /protein/.test(fixes) && 'Priority: keep the primary protein prominent, not buried',
  ].filter(Boolean)
  const dish = clean(input.name) || 'the selected dish'
  const positive = [
    ...corrections, ...guardrails, `Dish: ${dish}`, input.visibleIngredients && `Visible food details: ${input.visibleIngredients}`, 'Use a realistic single serving and do not add ingredients that were not specified', input.count && `Exact quantity: ${input.count}`,
    ...input.modifications, input.sauces && `Structural sauce: ${input.sauces}`,
    preset?.structure, input.fixNote && `Operator note (only if consistent with all locked rules): ${input.fixNote}`,
  ].filter((line): line is string => typeof line === 'string' && line.length > 0).map(clean).filter(Boolean).join('. ')
  const settings = studioPresetEdits()
  const custom = typeof settings.global === 'string' ? settings.global : ''
  const negative = [...new Set([
    ...BASE_NEGATIVES,
    ...(fast ? ['ceramic or glass plates beneath packaging'] : ['restaurant boxes and wrappers', 'more than two garnishes']),
    camera === 'side' ? 'overhead or elevated view' : 'tilted or eye-level view',
    ...(preset?.exclusions ?? []),
    ...(input.exclusions ?? '').split(/[\n,]+/),
    ...custom.split(/[\n,]+/),
    ...(/logo|text|pepper/.test(fixes) ? ['stray pepper specks', 'hallucinated typography'] : []),
  ].map(clean).filter(Boolean))].join(', ')
  return { positive, negative, camera } as const
}
