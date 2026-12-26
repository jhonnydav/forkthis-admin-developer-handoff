# Creator UX polish

## Stepper
Recipes retain four steps and Fast Hacks retain five in the proposed editor. Progress is compact and clickable on phone, tablet and desktop. Orange identifies the active step, navy marks completed steps and neutral indicates uncompleted steps. Each step retains its full accessible name, existing keyboard navigation, validation, draft, review and publishing behavior.

## Ingredient and order editor
Ingredient search includes common food-name shortcuts, clear/retry actions, result nutrition per 100 g, visible selected feedback, keyboard list navigation and a clear empty state. A household measure requires actual total grams; confirmed macros are hidden when the amount or measure is changed until recalculated. Demo ingredient results remain bundled examples, not live lookups. The Fast Hack order groups the base order, additions/removals and ordered counter instructions, with explicit controls and multiline instructions.

## Comparison
The creator shows the edited and usual order, per-serving differences by nutrient and unavailable readings as unavailable, never as inferred zero. The live service retains its existing usual-order name, calories and protein contract. The local demo additionally allows optional **verified** usual carbs, fat and fiber, preserved with its draft and studio review snapshot; these fields are not sent to the live service. Sodium and sugar remain unavailable until supported readings exist. No nutrition fact is inferred from a missing reading.
 
“Generate explanation” previews deterministic demo-only wording from values present on both sides. It is not a real AI call and does not infer a medical or nutritional benefit. The explanation invalidates when source values change and does not overwrite author-written benefits. Live AI requires an authorized provider and integration; the preview cannot fabricate baseline values.

All changes are for the existing local Admin design; there is no production deployment or production data write.

## Verification
Focused creator, ingredient and authoring regression: 18 tests passed. Actual local browser at 390 and 1440px: search, selection, portion calculation, order modifications, comparison and explanation, optional nutrient draft round-trip, both step sequences, step-change scrolling and no document horizontal overflow or external requests passed.

## Focused creator and review lanes
The Content workspace keeps existing `/content`, `/review` and `/review/:id` destinations under adjacent Content library and Review tabs; the sidebar has one Content entry. The Create action also supports `/content?create=1` (legacy `/create` routes there). The focused creator hides unrelated global navigation without unmounting current editor state, and offers Back to Content; correction inside an existing review stays in that review. The dish photo launcher opens a blank prompt conversation even before a dish title is entered, while actual generation requires a valid prompt.

Review shows only one selected status lane: items awaiting review or approved items awaiting final publishing. Its compact list rows preserve explicit selection, visible-item bulk approval with the existing attention-flag confirmation, row-level review, and all prior role restrictions. Approved rows display actual publishing blocker counts and open the existing per-item final checks; no new bulk-publish shortcut or automatic publishing was introduced. Filters, search, sort, status lane, and approved-item return navigation remain linkable. All source data and audit/workflow operations are retained.
 
Final verification: 66 focused tests, TypeScript, actual local browser at 390 and 1440 widths (both review lanes, explicit selection, focused creator, blank photo launch for both types, valid prompt gating and Back to Content), plus creator submission / in-place correction / re-approval / user-action local publish, all passed. No external requests or production changes.
