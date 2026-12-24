# ForkThis Admin · Creation flow review

Open **http://127.0.0.1:5294/content?review=creation**, choose **Open local workspace**, then **Create**. Only this local review exposes **A · Current / B · Proposed**. Both share ordinary draft fields; proposed-only input stays in B. Use a Fast-Food Hack to test restaurant setup and Recipe to test recipe-specific sections.

1. In B, enter an order name and choose an existing restaurant or **+ Add New Location**. Enter verified packaging and evidence, then **Use Brief in This Draft**. Research assistance is a prompt preview, not a connected search or model.
2. Select or add your own tags. Recipes and Fast Hacks start with no tags. Suggestions are distinct from selected tags. Enter adds a tag, Escape collapses suggestions, and tags are removable.
3. Enter ingredient quantity **and** a measurement. For household measures, enter measured total grams before calculating nutrition. Compare to Usual shows which values are available; missing fields are never filled with zero.
4. In **Dish Photo**, choose **Generate image** to see labelled, simulated candidates. Select one to inspect it without applying. The selected photo and **Edit Dish Context** occupy the compact left panel. Refinement chat takes 62% of desktop space, with independently scrolling conversation and a fixed, minimal Image Studio-style composer. On phones the chat moves below a collapsible photo summary. **Compare alternatives**, **Back to Candidates**, **Cancel Selection**, settings and **Restore Previous** let you refine without committing. **Use Image** explicitly applies the candidate to the draft and returns the live card preview.
5. For a new restaurant, choose and accept a reference and save the reusable **local** version-1 style. The reviewed dish image and approved packaging cues carry over; the template leaves future dishes and verified ingredients variable. Production persistence needs an approved backend contract.
6. **Review & Save** shows the recorded fields and section-specific **Edit** actions. **Return to Review** keeps the draft intact. **Approve & save** saves the card to this browser only.

## Source and boundaries

A reproduces the locally launched Admin handoff at `9c39870`; it is not a recorded snapshot of a production authenticated session. The separate integrated `gileadinc/Nutrition-UI` dev tree was checked at `466df9c`. Do not replace it wholesale: it already includes subsequent recipe-step, How-to-Order and allergen work. The integrated image service has real admin-only chat/session, preview, reference and generation-job routes. None are contacted by this review. A production port needs endpoint mapping, authenticated staging validation and an explicit publish decision. There is no verified persistent restaurant-style or admin-owned shared-tag-taxonomy creation API here. Fast Hack usual-order data does not supply a full nutrition baseline. No meeting-specific unknown has been promoted into a production fact.

## Reopening and verification

Run **Start Creation Review.command** in this isolated worktree. It binds to loopback only. The local demo uses the handoff's existing dependencies and existing mock photos; no model keys, authenticated credentials or paid generation are needed. Do not remove the shared dependencies while the review is in use.

- TypeScript: `node_modules/.bin/tsc -b --noEmit`.
- Focused Vitest: `VITE_FORKTHIS_FLOW_DEMO=true NODE_OPTIONS=--no-experimental-webstorage node_modules/.bin/vitest run --maxWorkers=1 src/studio/components/{CreationReview,CardStudioView,IngredientStep,RestaurantPrompts}.test.tsx src/studio/StudioApp.selection.test.tsx src/studio/studioBrief.test.ts`.
- Open Chrome and run `node scripts/qa-creation-review.cjs` with Playwright available (or set `FORKTHIS_PLAYWRIGHT_MODULE` to its installed module). The test starts its own isolated headless context, rejects all external requests, uses a synthetic restaurant and captures desktop/phone evidence in a new temporary directory. The regular browser profile is not used.
