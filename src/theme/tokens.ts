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
  /**
   * Full consumer look (client, 2026-09-25): off-white page, white panels —
   * the slate grounds are retired. `backgroundWarm` is the hover/track/
   * skeleton step (navy-50) and must read against both page and panel.
   *
   * Values in this block are written by ../design-tokens/sync.mjs from
   * design-tokens/colors.json — edit there, not here. Brief:
   * ../docs/2026-09-25-theme-rollout-brief.md.
   */
  backgroundWarm: '#F4F5F8',
  backgroundBase: '#FBFBFB',
  surfaceWhite: '#FBFBFB',
  surfaceCard: '#FFFFFF',

  /**
   * Primary: navy. Every action — buttons, links, save/send — and the focus
   * ring. White on it is 11.27:1. Orange no longer means action here: the
   * console has no Melo, so it carries no orange at all outside the
   * analytics `CHART_PALETTE`'s third categorical slot (design-qa #10).
   */
  primary: '#1B3A6B',
  primaryHover: '#18335F',
  primaryPressed: '#152D54',
  primarySoft: '#E8EBF0',
  onPrimary: '#FFFFFF',
  focus: '#1B3A6B',

  errorRed: '#B91C1C',
  brandNavy: '#1B3A6B',
  brandCream: '#FBFBFB',

  textPrimary: '#141B34',
  textSecondary: '#5A6180',
  textTertiary: '#666D7A',
  textOnDark: '#FFFFFF',
  textNeutral500: '#6B7280',
  textNeutral600: '#4B5563',

  borderDefault: '#DBDEE6',
  borderStrong: '#C6CEDA',
  borderDivider: '#ECECEC',

  /** Blue selection (2026-12-11: the admin palette is blue, white and orange). White on it is 6.4:1. */
  selected: '#2E5FA3',
  onSelected: '#FFFFFF',
  controlOn: '#2E5FA3',
  indicator: '#2E5FA3',
  eyebrow: '#BE4D0C',
  iconWell: '#EEF3FA',
  iconWellInk: '#2E5FA3',
  positive: '#E7F8F8',
  positiveInk: '#056664',

  statusLow: '#EF4444',
  statusOk: '#1B3A6B',
  statusGood: '#22A45D',
  statusOver: '#E08A1E',

  // Admin-only: status-pill fills for the content lifecycle (§6/§9).
  // Tinted fills, never shadows. Review keeps amber (warning semantics);
  // the rest moved into the teal/navy family on 2026-09-25.
  statusDraftFill: '#F4F5F8',
  statusDraftText: '#152D54',
  statusDraftDot: '#98A6BC',
  statusReviewFill: '#FEF3C7',
  statusReviewText: '#92400E',
  statusReviewDot: '#D97706',
  statusApprovedFill: '#E7F8F8',
  statusApprovedText: '#056664',
  statusApprovedDot: '#089E9A',
  statusPublishedFill: '#E8EBF0',
  statusPublishedText: '#1B3A6B',
  statusPublishedDot: '#1B3A6B',
  statusUnpublishedFill: '#FFFFFF',
  statusUnpublishedText: '#5A6180',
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
  raised: '0 4px 18px 0 #141B340D',
} as const

/** Chart colours draw only from this ramp (§8, §9 — QA-gated). */
/**
 * Categorical chart palette — validated, not chosen by eye.
 *
 * These are darkened/adjusted relatives of the ForkThis hues rather than the
 * literal brand tokens, because the literal ones fail: the brand teal
 * (#0ABAB5) and teal-dark (#2FA69A) sit ΔE 5.9 apart in normal vision, which
 * is indistinguishable, and navy and neutral-500 fall under the chroma floor
 * so they read as gray. Verified with the dataviz validator — all six checks
 * pass against the light chart surface (lightness band, chroma floor, CVD
 * separation, normal-vision floor, contrast >= 3:1).
 *
 * Slots are assigned in fixed order and never cycled. Teal leads because it
 * is the data hue in the navy/teal theme — every single-series chart uses
 * slot 0, and the remaining hues exist only where a real partition needs to
 * be told apart. (2026-09-25: reordered from orange-first. The four values
 * are unchanged, and the all-pairs validation below is order-independent, so
 * the set still passes.)
 *
 * **Four identity hues, not six (2026-09-21).** The previous six-slot set was
 * validated in adjacent-pairs mode, which only compares neighbours. But a
 * donut or a stacked column puts *non-adjacent* slots side by side, and in
 * all-pairs mode the set failed: plum↔violet ΔE 9.4 and amber↔orange ΔE 12.2
 * in NORMAL vision, both under the floor of 15 — and a normal-vision failure
 * is explicitly not excused by direct labels the way a CVD warning is. Tested
 * by subset: these four pass all-pairs cleanly, five (+amber) fail, six
 * (+plum) fail harder. So the palette's honest capacity is four.
 *
 * A fifth category folds into `CHART_OTHER` (see `topWithOther`) rather than
 * taking a generated hue.
 *
 * Re-validate before changing any value — and use --pairs all, which is the
 * mode that reflects what a donut actually shows:
 *   node <dataviz>/scripts/validate_palette.js "<hex,...>" \
 *     --mode light --surface "#FFFFFF" --pairs all
 */
export const CHART_PALETTE = [
  '#B94708', // burnt orange — the primary data hue
  '#1B3A6B', // navy — the second hue
  '#6C9AD6', // light blue
  '#F0A468', // light orange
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

/**
 * Single-hue ramp for magnitude (retention cells, the activity heatmap).
 * Sequential = one hue, light to dark; never a rainbow.
 *
 * Teal since 2026-09-25 (was orange), built along the pinned teal ramp in
 * design-tokens/colors.json so it matches the navy/teal theme. It keeps the
 * properties the 2026-09-21 orange ramp was rebuilt for: the light end clears
 * the white card surface (2.10:1, floor 2:1), lightness falls monotonically
 * with every OKLab-L step at least 0.06 apart (0.070, 0.061, 0.072, 0.077,
 * 0.088), and steps 0-2 take dark ink >= 4.5:1 while steps 3-5 take white
 * >= 4.5:1, so CohortGrid's flip at 50% still holds. Steps 0-2 and 4 are
 * mixes between neighbouring ramp stops; 3 is teal-700 and 5 is teal-900.
 */
export const CHART_SEQUENTIAL = [
  '#F5B38A',
  '#E58D59',
  '#CC713E',
  '#A84B19',
  '#84380F',
  '#602709',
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
