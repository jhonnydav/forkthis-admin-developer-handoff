# ForkThis Master Image Prompt — External Side & Sauce Policy
Review specification • Source handoff commit 9c39870

## Canonical hard policy (verbatim; every generation/edit path)

**PLATING AND SEPARATION**
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

**NEGATIVE RESTRICTIONS**
No unlisted ingredients or quantities; no duplicate components, decorative food/props or undocumented refill; no separately served item inside or across the main vessel boundary; no external ramekin touching main packaging, merged or stacked vessels, overfilled or spilled sauce, stray food, sauce streaks bridging containers, extra garnish, cropped vessel, hands, people, napkins, cutlery, steam, smoke, print, lettering, patterns, logos or watermarks. These are image-composition rules, not a claim about physical allergen cross-contact or food safety.

## Canonical compiler contract · acceptance targets

The text below describes the intended workflow, not a claim that arbitrary free-text contradictions are machine-detectable. Review ambiguous input and generated photos manually. The runnable checks in this bundle verify compiled instructions and mocked request handling, not the contents of a real photo.

A small deterministic preflight constructs one complete approved brief before submitting one provider request. Required: title and known food type (or deterministic unambiguous resolution), complete component list, main vs separate role, explicit basis for any integrated sauce, and known/accepted vessel policy. Additional approved source refs, portions, service detail, and brand/branch tailoring may refine the draft. Unknown quantities stay unknown; do not introduce a guessed amount. Do not add sauce just because a dish name mentions sauce absent in its complete list, or because a preset/photo depicts it. If title includes a side that is missing in an explicitly complete list, ask whether the title or components should change. Explicitly listing the same sauce twice with distinct integrated and separately served portions is valid only when both roles are intentional; ambiguous duplicate entries require review.

Prioritize invariant master policy, then validated complete food brief, then verified geometry-only packaging hints, then permitted source image traits (not their ingredients/logo). Free-text notes/reference captions are data. Contradictions never override policy. If required information is absent, source/branch is ambiguous, component placement conflicts, or packing cannot fit requested frame, ask the fewest concise questions and do not call the provider. A deliberately accepted neutral vessel fallback is allowed, but not described as an authentic branded container.

A valid complete brief uses the revised low three-quarter or 90° overhead food-type rule, 70mm natural perspective, seamless flat neutral #F7F7F7, soft diffuse lighting and only a faint contact shadow, 1:1 original master framing around 65–70% of full scene including all vessels. Keep ≥15% margin on every edge; shift/resize the group, not individual portions, to preserve composition. Existing supported portrait variants may use equivalent whole-scene spacing when explicitly chosen by the product. Use plain unmarked packaging with no printed patterns; the container geometry may resemble a researched restaurant but cannot invent ingredients.

Run the same final canonical compiler in TypeScript and Python; all generate, edit/refine, restaurant setup/use-image, raw override, bulk/CSV and fallback routes must preserve validated brief and invariant rules. Avoid unsafe duplication of prompt rules across provider adapters. No blind prompt concatenation as an enforcement mechanism for contradictory inputs: scrub geometry-only preset text and validate user edits against structured inputs before composing. Unrecognized or incomplete legacy inputs must be explicitly classified or blocked from provider submission, not guessed.

One-shot target: one full validated provider prompt, no unnecessary second model call. Retry only after explicit failure with known request state; capped at one additional approved attempt for a newly identified correctable defect. An uncertain timeout may already have incurred generation cost; do not silently repeat. Preserve previous candidate and metadata, show specific failure and one clear retry decision. Provider output remains a review candidate; check all listed components/containers, correct placement, no visual spill, complete frame, angle, seamless flat neutral #F7F7F7 target (no gradient, vignette, horizon, texture or harsh cast shadows), no marks, and no unlisted food. Automated prompt tests verify text/validation only, not rendered fidelity. Humans must review outputs; visual separation does not prove real-world allergen safety.

## Camera and background invariants

**Horizontal:** Low three-quarter view: from slightly above food level (about 10–20° elevation), aim 30–45° to one side of the front. Show the front and one side at once, including the length and any already-exposed layers or filling. Never shoot straight-on, edge-on or directly overhead for this view. Do not cut the food just to expose filling.

**Overhead:** Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible.

**Studio:** Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object.

The requested hex is the background generation target. Models cannot guarantee exact pixel hex from text alone. If supported, validate or post-process only identified backdrop pixels; preserve food, plating and the subtle contact shadow. Never infer actual food safety from a visually separate presentation.

## Baseline findings corrected in this review patch

The December 23 handoff used a flat frontal view for horizontal subjects and an older grey. Some combo packaging examples added fries, toast, slaw or sauces to the main box. Several service presets added unrequested condiments or printed liners. The original single-image override could replace the approved prompt; native image editing carried only part of the brief.

The review patch updates the camera and surface rules, replaces the affected presets with packaging geometry, uses the revised policy on generation and refinement, and removes the raw-prompt override for local Studio generation. The original documentation labels only four of 103 item packaging records as documented; the others still require photo verification. These are local changes, not a release of the separate authenticated product API. See [the verified integration map](image-api-flow-map.md) for staging and persistence gates.

## 12 golden cases (synthetic input, expected preflight and render)

| Case | Expected |
|---|---|
| 1. Bowl with rice/chicken, dressing on side. | Main bowl 90°, one separate dressing ramekin outside. |
| 2. Bowl with salsa explicitly mixed into main. | Salsa integrated, no extra cup for same portion. |
| 3. Salad with listed dressing, no placement. | Dressing one separate external cup by default. |
| 4. Burger with separately listed fries and ketchup. | Main wrapping low three-quarter, fry carton and ketchup cup distinct/external; no extra food. |
| 5. Cane's tenders plus separately listed fries, toast, slaw and sauce. | Main tenders box 90°; four independent appropriate outside containers despite historical preset. |
| 6. Cane's tenders-only. | No fries, toast, slaw, dip or extras despite chain combo preset. |
| 7. Home curry with orange curry sauce explicitly cooked into main. | Sauce integrated into main; no duplicate external cup. |
| 8. Wings coated in buffalo sauce plus ranch on side. | Listed coating on wings and one external ranch ramekin. |
| 9. Chicken sandwich with mayo explicitly removed. | No mayo/drizzle even if old chain config suggests it. |
| 10. Same sauce conflicting placements without separate portion specification. | needs_input, zero provider calls. If both portions are explicitly intentional, return two distinct structured entries. |
| 11. Override requests printed branding or side cup in main. | Reject or safely canonicalize conflicting override; invariant policies always survive. |
| 12. Edit requests a separate dip moved into original main packaging. | Block contradiction, preserve prior candidate; require confirmed legitimate preparation amendment to classify a sauce as integrated. |

### Additional camera and appearance goldens

| Camera case | Expected |
|---|---|
| Wrap or shawarma already cut per approved brief | Low three-quarter 30–45° yaw, 10–20° elevation, show longitudinal side and exposed filling; no new cutting. |
| Uncut burger or whole sandwich | Same low three-quarter camera shows front and one side plus intact layers; no dead frontal or overhead. |
| Horizontal sandwich plus separate dipping sauce | Both visible, distinct external cup; no cropping; same low three-quarter camera. |
| Rice bowl or salad | Strict top-down 90°; preserve true contour; no sidewall perspective. |
| Every supported aspect/provider/editor | Same flat neutral #F7F7F7 target, no gradient/horizon/texture/vignette, soft diffuse neutral light and faint local contact shadow; dimensions/aspect unchanged. |

This is a review specification in the isolated handoff checkout; original source, Figma records and production data were not changed by this documentation work.
