#!/usr/bin/env node
/**
 * Design-QA gate, adapted from app-web's (§9). Kept: no raw hex outside the
 * token layer, icons only via AppIcons, no competing icon set, no bare
 * <img>. Admin-specific: density scale, chart colours from the token
 * palette only.
 *
 * D-9 revised 2026-09-07: the shadow and orange-contrast checks below were
 * stricter than app-web's on purpose — admin used to ban box-shadow
 * outright and forbid white text on bright orange. Both are gone now that
 * admin matches app-web's actual visual language rather than a flatter,
 * more conservative reading of it: shadows are allowed but token-gated
 * (#4, same shape as app-web's #5), and white-on-orange is accepted rather
 * than banned (#8 now guards the token values themselves, mirroring
 * app-web's own #7, instead of banning the pairing).
 *
 * 2026-09-25 (full consumer look): navy acts, teal selects. #8 now guards the
 * white-on-teal selection (2.41:1) instead of white-on-orange, #10 bans orange
 * utilities outright, and #11/#12 are app-web's #7 (palette pinned) and #10
 * (no navy selected-state fill) adapted to admin's names. IDs are not
 * renumbered: older reports cite them.
 *
 * "A copied-unchanged gate that passes tells you nothing" (§9) — each
 * admin-specific check below has been run against a deliberate violation
 * to confirm it actually fires before being trusted green.
 *
 *   npm run design-qa
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

const sources = walk('src').filter((f) => /\.(tsx?|css)$/.test(f))
const read = (p) => strip(readFileSync(p, 'utf8'))

/** Files allowed to name raw hex: the token layer, and the generated
 * fixtures — seed.ts/population.ts carry the consumer app's own hex values
 * inside recipe/hack payloads, which is not a design-system violation. The
 * contrast test verifies exact token values, so it too is token-bearing. */
const TOKEN_FILES = [
  'src/theme/tokens.ts',
  'src/styles/tokens.css',
  'src/data/seed.ts',
  'src/data/population.ts',
  'src/theme/contrast.test.ts',
]

/**
 * Vendored third-party UI, exempt from the house rules below.
 *
 * `file-upload.tsx` is 21st.dev's @uvain/file-upload, installed verbatim on
 * 2026-09-21 at Johnny's direction. It ships lucide icons, raw Tailwind
 * colour utilities, its own shadow, a bare <img> and dark: variants — all of
 * which the rules here exist to prevent in house code. The exemption is
 * deliberate and narrow: the file stays byte-identical to upstream so it can
 * be re-pulled without replaying edits, and the adaptation happens at the
 * call site instead.
 *
 * Anything added here must be genuinely vendored. A house component that
 * "just needs an exception" is a rule being quietly repealed.
 */
const VENDORED = ['src/components/ui/file-upload.tsx']

/** Rules a vendored file is excused from — the ones that encode house style
 * rather than correctness. It is still bound by the rest. */
const houseRules = (files) => files.filter((f) => !VENDORED.includes(f))

const checks = [
  {
    id: '#1',
    label: 'No raw hex outside the token layer — colours come from tokens',
    run: () =>
      sources
        .filter((f) => !TOKEN_FILES.includes(f))
        .filter((f) => /#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b/.test(read(f))),
  },
  {
    id: '#2',
    label: 'Icons come only from AppIcons, never straight from the icon package',
    run: () =>
      sources
        .filter((f) => f !== 'src/theme/icons.ts')
        .filter((f) => /@hugeicons\/core-free-icons/.test(read(f))),
  },
  {
    id: '#3',
    label: 'No competing icon set',
    run: () => houseRules(sources).filter((f) => /from ['"]lucide-react['"]/.test(read(f))),
  },
  {
    id: '#4',
    label: 'Shadows are the two ported elevations, not ad-hoc box-shadows',
    // Same shape as app-web's own #5: what regresses is not the *presence*
    // of a shadow (D-9 no longer bans that) but someone hand-rolling a
    // box-shadow past the two values tokens.css declares.
    run: () => {
      // Remove only transition-[...] patterns to avoid false positives from
      // property names inside transition: arbitrary values, while still catching
      // hand-rolled box-shadows in other arbitrary values like [box-shadow:...].
      const removeTransitionArbitraryValues = (src) => src.replace(/transition-\[[^\]]*\]/g, (m) => ' '.repeat(m.length))
      return sources
        .filter((f) => !TOKEN_FILES.includes(f))
        .filter((f) => {
          const src = removeTransitionArbitraryValues(read(f))
          return (
            (/box-?[Ss]hadow/.test(src) && !/var\(--shadow-raised\)/.test(src)) ||
            /(?<![\w-])shadow-card(?![\w-])/.test(src)
          )
        })
    },
  },
  {
    id: '#5',
    label: 'Density scale — row heights and spacing come from admin tokens, not raw px',
    run: () => {
      const css = read('src/styles/tokens.css')
      const bad = []
      if (!/--admin-row-height:\s*44px/.test(css)) {
        bad.push('tokens.css missing --admin-row-height: 44px')
      }
      if (!/--admin-sidebar-width:\s*256px/.test(css)) {
        bad.push('tokens.css missing --admin-sidebar-width: 256px')
      }
      return bad
    },
  },
  {
    id: '#6',
    label: 'Bare <img> is banned — every image goes through AppImage',
    run: () =>
      houseRules(sources)
        .filter((f) => !f.endsWith('src/components/AppImage.tsx'))
        .filter((f) => /<img[\s>]/.test(read(f))),
  },
  {
    id: '#8',
    label: 'Blue selections retain readable text',
    // 2026-09-25 (full consumer look): the one sub-AA pair left is white text
    // and a check on the teal-500 selected fill, 2.41:1 — a client decision,
    // as in app-web. What this guards against is someone quietly "fixing" it
    // by darkening the fill or swapping the label to navy, which would
    // overrule the decision instead of resolving it. contrast.test.ts pins
    // the same pair; this makes sure that pin is not deleted either.
    // (Was: white on orange 2.84:1 — retired with orange-as-action.)
    run: () => {
      const t = read('src/theme/tokens.ts')
      const test = read('src/theme/contrast.test.ts')
      const bad = []
      if (!/\bselected:\s*'#2E5FA3'/.test(t)) bad.push('selected is no longer accessible blue #2E5FA3')
      if (!/\bonSelected:\s*'#FFFFFF'/.test(t)) bad.push('onSelected is no longer white — the 2026-09-25 decision was overruled')
      if (!/contrast\(COLORS\.onSelected, COLORS\.selected\)\)\.toBeGreaterThanOrEqual\(4\.5\)/.test(test)) bad.push('selected text must pass AA contrast')
      return bad
    },
  },
  {
    id: '#9',
    label: 'Every colour utility resolves to a declared token — a typo renders invisible',
    run: () => {
      const css = read('src/styles/tokens.css')
      const declared = new Set([...css.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]))
      // Tailwind built-ins that are not tokens but are legitimate.
      const builtin = new Set(['transparent', 'current', 'inherit', 'white', 'black'])
      const prefixes = 'bg|text|border|ring|fill|stroke|outline|divide|from|to|via|placeholder|decoration|accent|caret|ring-offset'
      const re = new RegExp(
        String.raw`(?<![\w-])(?:[a-z-]+:)*(?:${prefixes})-([a-z]+(?:-[a-z0-9]+)*)(?:\/\d+)?(?![\w-])`,
        'g',
      )
      // Non-colour utilities sharing these prefixes. Anchored at a segment
      // boundary (`-` or end of string) so a single-letter alternative like
      // `t` only matches a bare directional/axis suffix (e.g. `t-4` from
      // `border-t-4`) — not as a prefix of an unrelated captured name.
      // Without the boundary, `t` alone would swallow anything starting
      // with "t", including every `text-*` token name (this project's
      // tokens embed the category word, e.g. `text-primary`, `text-tertiary`),
      // making the check a near no-op for exactly the classes it exists to
      // catch. See task-2-report.md "Concerns" for the brief-vs-code
      // discrepancy this fixes.
      const notColour = /^(\d|x|y|t|b|l|r|s|e|opacity|collapse|separate|none|solid|dashed|dotted|double|hidden|left|right|center|justify|start|end|xs|sm|base|lg|xl|\dxl|wrap|nowrap|balance|pretty|ellipsis|clip|inset|offset|gradient|linear|radial|conic|auto|cover|contain|fixed|local|scroll|no-repeat|repeat|bottom|top|clip|origin|blend|size|position|underline|overline|line-through|slice|clone|shadow|mono|sans|serif|anchor)(?:-|$)/

      // Remove Tailwind arbitrary-value brackets [...] by replacing with spaces
      // to avoid false positives on CSS property names inside arbitrary values.
      const removeBrackets = (src) => src.replace(/\[[^[\]\n]*\]/g, (m) => ' '.repeat(m.length))

      const problems = []
      for (const f of houseRules(sources).filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'))) {
        if (TOKEN_FILES.includes(f)) continue
        const cleaned = removeBrackets(read(f))
        for (const m of cleaned.matchAll(re)) {
          const name = m[1]
          // declared checked first so a legitimately declared token can
          // never be shadowed by a notColour entry added later.
          if (declared.has(name) || builtin.has(name) || notColour.test(name)) continue
          problems.push(`${f}: ${m[0]}`)
        }
      }
      return problems
    },
  },
  {
    id: '#7',
    label: 'Chart colours come from CHART_PALETTE, never a raw hex or a charting default',
    run: () =>
      sources
        .filter((f) => f.startsWith('src/lib/metrics/') || f.startsWith('src/components/chart'))
        .filter((f) => !TOKEN_FILES.includes(f))
        .filter((f) => /#[0-9a-fA-F]{6}\b/.test(read(f)) && !/CHART_PALETTE/.test(read(f))),
  },
  {
    id: '#10',
    label: 'Orange is not action — no orange utilities in house code',
    // 2026-09-25: every action moved to navy, and the console has no Melo, so
    // it has no orange accent either. Tightened from "only Button, LogoMark
    // and chart tokens": neither of those uses orange any more. The one
    // orange left is CHART_PALETTE slot 2, a validated categorical hex in
    // tokens.ts that charts read as a value, never as a utility.
    run: () => {
      // Ignore Tailwind arbitrary-value brackets [...] the same way #9 does,
      // so `[box-shadow:...]` or similar arbitrary values naming "orange"
      // in an unrelated CSS property don't false-positive.
      const removeBrackets = (src) => src.replace(/\[[^[\]\n]*\]/g, (m) => ' '.repeat(m.length))
      return houseRules(sources)
        .filter((f) => !TOKEN_FILES.includes(f))
        .filter((f) =>
          /(?<![\w-])(?:[a-z-]+:)*(?:bg|text|border|ring|from|to|fill|stroke|outline|decoration|accent|caret)-orange|--color-orange/.test(
            removeBrackets(read(f)),
          ),
        )
    },
  },
  {
    id: '#11',
    label: 'The admin palette uses the intended semantic colors',
    // Mirrors app-web's #7, adapted to admin's token names: navy primary,
    // teal selection, off-white page, white panels — and no orange token,
    // so orange-as-action cannot come back by name.
    run: () => {
      const t = read('src/theme/tokens.ts')
      const colors = t.match(/export const COLORS = \{[\s\S]*?\n\}/)?.[0] ?? ''
      const bad = []
      if (!/\bprimary:\s*'#1B3A6B'/.test(colors)) bad.push('primary is no longer navy #1B3A6B')
      if (!/\bfocus:\s*'#1B3A6B'/.test(colors)) bad.push('focus is no longer navy #1B3A6B')
      if (!/\bselected:\s*'#2E5FA3'/.test(colors)) bad.push('selected is no longer accessible blue #2E5FA3')
      if (!/\bbackgroundBase:\s*'#FBFBFB'/.test(colors)) bad.push('the page ground is no longer off-white #FBFBFB')
      if (!/\bsurfaceCard:\s*'#FFFFFF'/.test(colors)) bad.push('panels are no longer white #FFFFFF')
      if (/\borange[A-Za-z]*:/.test(colors)) bad.push('COLORS declares an orange token again')
      return bad
    },
  },
  {
    id: '#12',
    label: 'Selection uses the selection and indicator tokens',
    // 2026-09-25: navy acts, teal selects. Adapted from app-web's #10 to
    // admin's condition names. A ternary whose condition names a selection
    // state and whose branch paints bg-primary or bg-brand-navy is the
    // regression. Also: teal-500 as a thin ring, border or outline is 2.41:1
    // on white, under the 3:1 non-text floor — marks use `indicator`.
    run: () =>
      houseRules(sources)
        .filter((f) => !TOKEN_FILES.includes(f) && f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
        .flatMap((f) => {
          const src = read(f)
          const navy = [
            ...src.matchAll(
              /\b(selected|active|isActive|checked|isChecked|current|open|on|enabled|[\w.]+ === [\w.]+)\s*\n?\s*\?\s*['"`][^'"`]*\bbg-(?:primary|brand-navy)\b(?!-)/g,
            ),
          ]
          const marks = [...src.matchAll(/(?<![\w-])(?:[a-z-]+:)*(?:ring|border|outline|divide)-selected(?![\w-])/g)]
          return [
            ...(navy.length ? [`${f}: ${navy.length}× navy selected-state fill`] : []),
            ...(marks.length ? [`${f}: ${marks.length}× selection color as a bare mark (use indicator)`] : []),
          ]
        }),
  },
]

let failed = 0
for (const check of checks) {
  const problems = check.run()
  if (problems.length) {
    failed += problems.length
    console.error(`✗ ${check.id} ${check.label}`)
    for (const p of problems) console.error(`    ${p}`)
  } else {
    console.log(`✓ ${check.id} ${check.label}`)
  }
}

if (failed) {
  console.error(`\ndesign-qa failed: ${failed} problem(s)`)
  process.exit(1)
}
console.log('\ndesign-qa passed')
