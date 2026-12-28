/**
 * Design tokens forked from `../app-web/src/theme/tokens.ts` (D-4). Same
 * ForkThis palette and type scale as the consumer app — this is meant to
 * read as the same product's back office.
 *
 * 2026-09-14: crisp neutral (ADMIN-UI-REFRESH-SPEC) supersedes the 09-07 language.
 *
 * Unlike `src/data/seed.ts` and `src/data/population.ts`, this file is
 * hand-owned, not generated (D-4: "content is generated, tokens are
 * forked — different treatment, on purpose").
 */

export const COLORS = {
  // White canvas; the legacy warm role is a light neutral for hover and loading.
  backgroundWarm: '#F4F6F9',
  backgroundBase: '#FFFFFF',
  surfaceWhite: '#FFFFFF',
  surfaceCard: '#FFFFFF',

  // Navy carries primary actions and focus. Orange accents never replace text contrast.
  primary: '#1B3A6B',
  primaryHover: '#173259',
  primaryPressed: '#132B4C',
  primarySoft: '#E9EDF5',
  onPrimary: '#FFFFFF',
  focus: '#1B3A6B',

  errorRed: '#B91C1C',
  brandNavy: '#1B3A6B',
  brandCream: '#FEF5E6',
  accent: '#FF7A00',
  accentButton: '#C74E00',
  onAccentButton: '#FFFFFF',
  accentInk: '#9C410B',
  accentSoft: '#FFF0E2',

  textPrimary: '#1B3A6B',
  textSecondary: '#4E5C72',
  textTertiary: '#5E687A',
  textOnDark: '#FFFFFF',
  textNeutral500: '#6B7280',
  textNeutral600: '#4B5563',

  borderDefault: '#DBDEE6',
  borderStrong: '#C6CEDA',
  borderDivider: '#ECECEC',

  // Slate blue selects; the brand navy remains the primary-action fill.
  selected: '#314A71',
  onSelected: '#FFFFFF',
  controlOn: '#314A71',
  indicator: '#314A71',
  eyebrow: '#9C410B',
  iconWell: '#E9EDF5',
  iconWellInk: '#314A71',
  metricTeal: '#00CFCF',
  metricTealInk: '#007A7A',
  metricTealSoft: '#E5F4F4',
  positive: '#FFF0E2',
  positiveInk: '#9C410B',

  statusLow: '#EF4444',
  statusOk: '#1B3A6B',
  statusGood: '#9C410B',
  statusOver: '#E08A1E',

  // Admin-only: status-pill fills for the content lifecycle (§6/§9).
  // Tinted fills, never shadows. Review keeps amber (warning semantics);
  // approved uses orange and the rest use navy/neutral; metric teal is chart-only.
  statusDraftFill: '#F3F0EC',
  statusDraftText: '#173259',
  statusDraftDot: '#98A6BC',
  statusReviewFill: '#FEF3C7',
  statusReviewText: '#92400E',
  statusReviewDot: '#D97706',
  statusApprovedFill: '#FFF0E2',
  statusApprovedText: '#9C410B',
  statusApprovedDot: '#9C410B',
  statusPublishedFill: '#E9EDF5',
  statusPublishedText: '#1B3A6B',
  statusPublishedDot: '#1B3A6B',
  statusUnpublishedFill: '#FFFFFF',
  statusUnpublishedText: '#4E5C72',
  statusUnpublishedDot: '#9CA3AF',
} as const

export type ColorToken = keyof typeof COLORS

export const SEMANTIC = {
  primaryAction: COLORS.primary,
  errorText: COLORS.errorRed,
} as const

/**
 * Card elevation — ported from app-web, then trimmed. `--shadow-card` is
 * retired from panels (spec §4 — panels are border-only); `raised` is for
 * anything that floats above the page (a bottom sheet, a popover, the
 * mobile sidebar drawer). Apply via the `shadow-raised` utility Tailwind
 * generates from `--shadow-raised` in tokens.css — this export exists so
 * non-Tailwind consumers (inline `style`) have the same value to reach
 * for, the way app-web's own `SHADOWS` does. Never a second shadow value.
 */
export const SHADOWS = {
  raised: '0 4px 18px 0 #1B3A6B0D',
} as const

/** Categoricals use the approved Web metric teal as the primary series.
 * Navy, accessible blue and orange distinguish subsequent labelled series.
 * The bright teal uses the contrast-safe teal ink edge on white; use direct labels and
 * legends rather than expecting colour alone to distinguish categories.
 * A fifth category folds into the neutral CHART_OTHER bucket. */
export const CHART_PALETTE = [
  COLORS.metricTeal,
  COLORS.brandNavy,
  '#5D89C6',
  '#B94708',
] as const

/**
 * The residual bucket, deliberately outside `CHART_PALETTE`.
 *
 * "Other" is not an entity, so it does not get an identity hue — it gets a
 * neutral, and it is always direct-labelled. This is why it sits below the
 * chroma floor the categorical validator enforces: that floor governs hues
 * that carry identity, and this one carries the absence of it.
 */
export const CHART_OTHER = '#8A8F98'

/** Sequential teal ramp for magnitude. The approved metric teal anchors the
 * midpoint; steps 0–2 take deep navy label ink, steps 3–5 take white ink (>=4.5:1). Pair each background with CHART_SEQUENTIAL_INK; ordinary brand navy is too light on the middle swatches. */
export const CHART_SEQUENTIAL = [
  '#83BDBD',
  '#6BAEAE',
  '#4D9999',
  COLORS.metricTealInk,
  '#006363',
  '#004747',
] as const

/** Shared deep navy (#0D1C33) preserves the teal ramp without sacrificing small label contrast. */
export const CHART_SEQUENTIAL_INK = [
  '#0D1C33', '#0D1C33', '#0D1C33', COLORS.textOnDark, COLORS.textOnDark, COLORS.textOnDark,
] as const

/** Every ForkThis text style tracks at -3% of its own size. */
export const tracking = (fontSize: number): string =>
  `${Number((fontSize * -0.03).toFixed(4))}px`

export type TextStyleSpec = {
  size: number
  weight: 300 | 400 | 500 | 600 | 700 | 800
  lineHeight?: number
  color: ColorToken | keyof typeof SEMANTIC
}

/**
 * Type scale, rebuilt 2026-09-08.
 *
 * The previous set had a 16px section title against 14px body — one to two
 * pixels of separation is not a hierarchy, it is a rounding error, and the
 * page read as one flat wall of text. It also used weight 800 almost
 * everywhere, which is a blunt instrument: when everything is extrabold,
 * nothing is emphasised and the only tool left for importance is colour.
 *
 * So: **size carries emphasis, weight stops shouting.** Steps are far
 * enough apart to be read as different roles (28 / 32 / 15 / 13 / 12 / 11),
 * and the heaviest weight in the console is now 700. Inter at 700 with
 * tighter tracking reads more confident at display sizes than 800 does.
 */
export const TEXT = {
  pageTitle: { size: 28, weight: 700, lineHeight: 34, color: 'brandNavy' },
  sectionTitle: { size: 15, weight: 700, lineHeight: 20, color: 'brandNavy' },
  /** Larger than the old 24 and a step lighter: a headline number earns
   * attention by size, not by heft. */
  tileValue: { size: 32, weight: 700, lineHeight: 34, color: 'textPrimary' },
  tileLabel: { size: 12, weight: 500, lineHeight: 16, color: 'textSecondary' },
  body: { size: 13, weight: 300, lineHeight: 19, color: 'textPrimary' },
  label: { size: 13, weight: 500, lineHeight: 18, color: 'textPrimary' },
  caption: { size: 12, weight: 300, lineHeight: 17, color: 'textSecondary' },
  micro: { size: 11, weight: 500, lineHeight: 15, color: 'textSecondary' },
} as const satisfies Record<string, TextStyleSpec>

export type TextStyleToken = keyof typeof TEXT

/**
 * Vertical rhythm, added 2026-09-08.
 *
 * Everything used to sit on a 12–16px gap, which meant a chart and its own
 * caption were as far apart as two unrelated sections — so nothing grouped
 * and the eye had no way to parse the page. The rule now is simply that
 * **space between sections exceeds space within them**, which is what makes
 * a group read as a group.
 */
export const RHYTHM = {
  /** Inside a panel: title to content. */
  tight: 12,
  /** Between siblings in one grid. */
  grid: 16,
  /** Panel padding. */
  panel: 20,
  /** Between one section and the next. */
  section: 32,
} as const

/** Admin density scale (D-4) — deliberately tighter than the consumer app. */
export const DENSITY = {
  tableRow: 44,
  sidebarWidth: 256,
  pagePadding: 24,
  gapSm: 8,
  gapMd: 16,
  gapLg: 24,
} as const

/**
 * Palettes for the simulated image provider.
 *
 * These live in the token layer because design-QA #1 bans raw hex outside
 * it, and the rule is right even here — but note what makes this case
 * unusual: the values are baked into generated image *bytes*, rendered as a
 * standalone SVG blob outside the document, so they cannot be CSS variables
 * the way every other colour in this console is. Keeping them here anyway
 * means there is still exactly one file to read to know what colours the
 * console can produce.
 *
 * Warm and food-adjacent, drawn near the console's own ground tones so the
 * placeholders sit in the UI rather than shouting over it. They are
 * deliberately flat and unphotographic — see `lib/imageProvider/mock.ts`.
 */
export const PLACEHOLDER_PALETTES = [
  ['#E8DCC8', '#C97B4A', '#8C6B4F', '#D9C7A3'],
  ['#EDE3D2', '#B4713C', '#7A8B5A', '#DCCFB4'],
  ['#E6E0D4', '#D08A3E', '#6F7F62', '#CBBEA4'],
  ['#EFE6D8', '#A85D3B', '#94A57C', '#D5C8AE'],
] as const

/** The ink used for the SIMULATED watermark burnt into every mock image. */
export const PLACEHOLDER_INK = '#5A5348'
