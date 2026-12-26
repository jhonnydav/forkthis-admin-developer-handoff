import { describe, expect, it } from 'vitest'
import { COLORS } from '@/theme/tokens'

const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Text pairs used throughout the admin must clear AA.
 */
const AA_PAIRS: [string, string, string][] = [
  // Ink on the grounds.
  ['ink on panel', COLORS.textPrimary, COLORS.surfaceCard],
  ['ink on ground', COLORS.textPrimary, COLORS.backgroundBase],
  ['ink on hover', COLORS.textPrimary, COLORS.backgroundWarm],
  ['secondary on panel', COLORS.textSecondary, COLORS.surfaceCard],
  ['secondary on ground', COLORS.textSecondary, COLORS.backgroundBase],
  ['secondary on hover', COLORS.textSecondary, COLORS.backgroundWarm],
  ['tertiary on panel', COLORS.textTertiary, COLORS.surfaceCard],
  ['tertiary on ground', COLORS.textTertiary, COLORS.backgroundBase],
  ['tertiary on hover', COLORS.textTertiary, COLORS.backgroundWarm],
  // Primary: every action, link and the focus ring.
  ['white on primary', COLORS.onPrimary, COLORS.primary],
  ['white on primary hover', COLORS.onPrimary, COLORS.primaryHover],
  ['white on primary pressed', COLORS.onPrimary, COLORS.primaryPressed],
  ['primary on panel', COLORS.primary, COLORS.surfaceCard],
  ['primary on ground', COLORS.primary, COLORS.backgroundBase],
  ['primary on primary-soft (active nav)', COLORS.primary, COLORS.primarySoft],
  ['secondary on primary-soft (rail notes inside the active item)', COLORS.textSecondary, COLORS.primarySoft],
  ['brand navy headings on panel', COLORS.brandNavy, COLORS.surfaceCard],
  ['brand navy headings on ground', COLORS.brandNavy, COLORS.backgroundBase],
  ['primary on hover (secondary button)', COLORS.primary, COLORS.backgroundWarm],
  ['focus on ground', COLORS.focus, COLORS.backgroundBase],
  // Accent roles that carry text. Exact orange is decorative on light surfaces.
  ['accent ink on canvas', COLORS.accentInk, COLORS.backgroundBase],
  ['accent ink on panel', COLORS.accentInk, COLORS.surfaceCard],
  ['accent ink on accent soft', COLORS.accentInk, COLORS.accentSoft],
  ['eyebrow on panel', COLORS.eyebrow, COLORS.surfaceCard],
  ['eyebrow on ground', COLORS.eyebrow, COLORS.backgroundBase],
  ['icon-well ink on well', COLORS.iconWellInk, COLORS.iconWell],
  ['positive ink on positive', COLORS.positiveInk, COLORS.positive],
  ['positive ink on panel', COLORS.positiveInk, COLORS.surfaceCard],
  ['error on panel', COLORS.errorRed, COLORS.surfaceCard],
  ['white on error', COLORS.textOnDark, COLORS.errorRed],
  // Status chips — each always carries its word.
  ['draft', COLORS.statusDraftText, COLORS.statusDraftFill],
  ['review', COLORS.statusReviewText, COLORS.statusReviewFill],
  ['approved', COLORS.statusApprovedText, COLORS.statusApprovedFill],
  ['published', COLORS.statusPublishedText, COLORS.statusPublishedFill],
  ['unpublished', COLORS.statusUnpublishedText, COLORS.statusUnpublishedFill],
]

/**
 * Non-text marks: WCAG 1.4.11 asks 3:1 against the surface they sit on.
 * `indicator` draws drop lines, drag targets and checked rings; `controlOn`
 * fills checkboxes and radios.
 */
const GRAPHIC_PAIRS: [string, string, string][] = [
  // The exact approved orange on approved navy is a graphic pairing only.
  // Normal text on navy uses onPrimary (white), checked above.
  ['decorative orange on brand navy', COLORS.accent, COLORS.brandNavy],
  ['indicator on panel', COLORS.indicator, COLORS.surfaceCard],
  ['indicator on ground', COLORS.indicator, COLORS.backgroundBase],
  ['control-on on panel', COLORS.controlOn, COLORS.surfaceCard],
  ['focus ring on panel', COLORS.focus, COLORS.surfaceCard],
]

describe('full consumer look contrast', () => {
  it.each(AA_PAIRS)('%s passes AA (4.5:1)', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(GRAPHIC_PAIRS)('%s clears the 3:1 non-text floor', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3)
  })

  it('keeps the approved bright accent, navy and white panels', () => {
    expect(COLORS.primary).toBe('#1B3A6B')
    expect(COLORS.brandNavy).toBe(COLORS.primary)
    expect(COLORS.focus).toBe(COLORS.primary)
    expect(COLORS.textPrimary).toBe(COLORS.primary)
    expect(COLORS.primaryHover).toBe('#173259')
    expect(COLORS.primaryPressed).toBe('#132B4C')
    expect(COLORS.backgroundBase).toBe('#FFFFFF')
    expect(COLORS.brandCream).toBe('#FEF5E6')
    expect(COLORS.surfaceCard).toBe('#FFFFFF')
    expect(COLORS.accent).toBe('#FF7A00')
  })

  it('keeps blue selections readable', () => {
    expect(COLORS.selected).toBe('#314A71')
    expect(COLORS.onSelected).toBe('#FFFFFF')
    expect(contrast(COLORS.onSelected, COLORS.selected)).toBeGreaterThanOrEqual(4.5)
  })

  it('never uses navy as the selected fill', () => {
    expect(COLORS.selected).not.toBe(COLORS.primary)
    expect(COLORS.selected).not.toBe(COLORS.brandNavy)
  })

  it('distinguishes draft from unpublished by more than tone', () => {
    // Unpublished is outlined on white; draft is filled.
    expect(COLORS.statusUnpublishedFill).toBe('#FFFFFF')
    expect(COLORS.statusDraftFill).not.toBe(COLORS.statusUnpublishedFill)
  })
})
