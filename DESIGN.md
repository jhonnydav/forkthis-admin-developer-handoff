# ForkThis admin design system

## Product and visual intent

This is a light, task-focused internal product for content operators. A reviewer examines food color, background isolation and framing at a desk in ordinary daylight, so the Studio stays light with a cool-neutral proofing surround and true-white artwork. The console retains its ForkThis navy/teal identity. There is no dark theme.

`PRODUCT.md` records the product context. The supplied ForkThis Admin Portal UI/UX Handoff Spec controls the Studio workflow. The general image-platform blueprint informs version groups and comparison; it does not introduce a new frontend architecture.

## Foundations and source of truth

| Foundation | Source | Contract |
| --- | --- | --- |
| Color palette and application mapping | `../design-tokens/colors.json` | Only the app-admin selection roles changed; other applications retain their mappings. Studio color roles are now managed here too. |
| Runtime color mirrors | `src/styles/tokens.css`, `src/theme/tokens.ts` | CSS and TypeScript roles must match. Navy acts; accessible dark teal selects; amber warns; deep red reports errors; status is always named. |
| Component roles and states | `src/styles/components.css` | `--ui-*` aliases provide action, focus, text, surface, border, selected and error roles. Colors come from existing palette tokens. |
| Typography | Poppins in the console; self-hosted Manrope in Studio/production views | The two skins retain their documented product roles and use the same component behavior. Monospace is reserved for technical data and prompt inspection. |
| Spacing | `--ui-space-*` | 4, 8, 12, 16, 20, 24, 32, 40px; use larger space between sections than within a group. Chart geometry and optical offsets are not layout spacing tokens. |
| Shape | `--ui-radius-*` | 4, 8, 12, 16px and full radius. The bespoke production CSS consumes these roles. |
| Elevation | `--shadow-raised` and `SHADOWS.raised` | One matching soft elevation; no locally invented shadow palette. |
| Motion | `--ui-motion-fast`, `--ui-motion-normal`, `--ui-ease` | Short state transitions. Reduced-motion settings remove animation and travel. |
| Icons | `AppIcons` | One shared Hugeicons registry. Status dots/checks are geometric state indicators and have text labels. |

Selection uses existing teal-800 (`#056664`) with white text. The former teal-500 fill did not provide AA text contrast. The contrast tests and design-QA checks now validate the corrected role rather than expecting an obsolete orange value. The bright brand teal remains in the shared palette.

The console and Studio are two explicit skins of one system. `.sw-root`, `.studio-catalogue`, `.studio-presets`, `.content-catalogue`, or `data-ui-skin="studio"` set component-role aliases. Layout-specific classes may control density and framing; they do not replace keyboard behavior or native disabled states.

## Component catalogue

Open `/design-system` to review the live reference. It contains actual component instances and clearly labelled local samples. It never changes the catalogue or calls a generation service.

| Component | States and behavior |
| --- | --- |
| `Button`, `IconButton` | Primary, secondary, ghost, danger and plain visual treatments. Default, hover, focus, pressed, disabled and loading states. Loading exposes `aria-busy` and blocks activation. Icon buttons require an accessible label. Preserve native submit behavior explicitly. |
| `Field` | Visible associated label; hint or error connected with `aria-describedby`; generated or supplied IDs; required/invalid state propagated to the child. Inline errors are described on focus; one form summary can announce the failure without making every field an alert. |
| `Input`, `Textarea`, `Select` | Editable, focused, invalid, disabled and read-only states. `unstyled` retains a specialist layout while keeping common semantic state behavior. Native file and checkbox/radio types retain browser behavior. |
| `Checkbox`, `Switch` | Native checked/unchecked, partial selection and disabled semantics. Switch uses the native checkbox with `role="switch"`; the track is decorative. |
| `Tabs`, `Segmented` | Controlled single selection, roving tab stop, arrow keys, Home/End, disabled-choice skipping and RTL arrow direction. Tabs can bind real panel IDs. Route tabs remain router links instead. |
| `Chip` | Static metadata or an actionable selected/unselected/disabled choice. Selection has a check and its accessible pressed/checked state. |
| `StatusBadge`, `ImageStatusBadge` | Content lifecycle is separate from image readiness. Draft, review, approved, published and unpublished content; needs-image, image-review, approved-image and flagged imagery. Labels and shapes accompany color. |
| `Notice` | Info, success, warning and error banners. Error uses `role="alert"`; other feedback uses a polite status. Actions are real callbacks or links. |
| `LiveMessage` | Compact inline status/error announcements where a banner would disrupt a counter, toolbar or dense workbench. Layout remains owned by the screen. |
| `EmptyState` | First-use empty, filtered-empty, success/caught-up, missing-record/error and permission states. Title, explanation and useful recovery action; no fake controls. |
| `Skeleton`, `LoadingState` | Hidden placeholder geometry plus one named busy status. Used for lazy routes, imports, image bytes and generation. Never invent network loading for synchronous local filters. |
| `Progress` | Determinate when a real value is supplied, otherwise indeterminate. Values are clamped to valid bounds. The reference page labels its static value as an example. |
| `Dialog` | Native modal top layer, bounded viewport, Escape cancellation and focus return. Used for preview, import, insights and recurring-issue capture. |
| `ModalSurface` | Focus containment and return for existing custom sheets and nested confirmations. The top sheet owns focus; native dialogs take precedence. Existing dismissal/data-loss policies remain intact. |
| `Panel`, `Badge` | Shared surfaces and noninteractive metadata. They do not acquire fake loading, disabled or hover behavior. |

The plain button and unstyled field options are adapters for existing Studio, chart and editor layouts, not a second component library. All first-party JSX buttons, inputs, textareas and selects route through the shared primitives.

## State contract

1. **Default / hover / pressed:** shape and action hierarchy stay recognizable. Do not communicate selection through color alone.
2. **Keyboard focus:** every interactive control has a visible focus indicator. The shell has a skip-to-content link. Single-choice groups have one tab stop.
3. **Disabled / read-only:** disabled controls cannot activate; read-only values remain focusable/selectable. Explain unavailable operations in the surrounding workflow when the reason is not obvious.
4. **Busy:** block duplicate submissions while preserving input. Name the operation. Keep cancellation available for cancellable generation.
5. **Validation:** preserve non-sensitive input, associate each error with its field, and announce the blocking error once. Authentication demo forms use this same contract.
6. **Empty / filtered:** distinguish no items from no matches and offer the appropriate create/import/reset action.
7. **Error / retry:** preserve configuration and use a real recovery action. Route crashes do not display raw internal exception messages.
8. **Success / saved:** state exactly what was saved and where. Local image approval never claims AWS publication.
9. **Permission / not found:** show a named state with a useful destination rather than an unexplained disabled page or silent redirect.
10. **Responsive / accessibility:** support narrow layouts, wrapping text, reduced motion and forced colors. Native semantics take precedence over decorative ARIA. Controls should work at text zoom without clipping.

## Route and workflow coverage

| Route family | Shared state coverage | Specialized behavior retained |
| --- | --- | --- |
| Sign-in, recovery, reset | Shared controls, associated validation/summary, disabled/focus states | Simulated sign-in and reset remain explicitly identified. |
| Overview, People, Content analytics | Lazy loading, chart empty states, control primitives, feedback, insight/filter dialogs | MapLibre owns its imperative map controls; their existing token-based focus styles remain. Native map errors retain recovery. |
| Content catalogue and expert editor | Empty/filter states, pagination/action controls, field validation, feedback, leave/preview dialogs | Content lifecycle and current-page bulk selection remain unchanged. |
| Guided creator | Shared fields, selection, busy buttons, error/status feedback, photo states | Draft preservation, leave guard and five-check image approval remain separate. |
| Review queue and detail | Caught-up/empty/filter states, action/field primitives, summary feedback | The rejection panel and wide media inspector remain intentionally non-modal so adjacent content stays usable. |
| Image queue and dish Studio | Shared controls, empty/missing states, busy generation, image status, QA validation, feedback, flags dialog | Crop overlays and white-pixel inspection remain specialist canvas tools. |
| Freeform Studio and per-item image generation | Shared controls, failure/status feedback and modal surfaces | Unkept generated options remain session-scoped; simulated images cannot publish. |
| Media library and uploads | Loading/fallback imagery, empty/filter states, shared controls, modal focus, upload validation | The vendored `ui/file-upload.tsx` retains its upstream implementation; first-party adapters own product behavior. |
| Presets and Settings | Shared controls, validation/status, disabled/read-only states and permission empty state | Preset/flag changes remain browser-local; Settings retains its leave guard. |
| Unknown route / render failure | Shared not-found/recovery state | Legacy routes with known replacements retain explicit redirects. |
| `/design-system` | Interactive reference for every primitive and state family | Samples operate only on component-local state. |

## Enforcement and verification

`npm run design-system:check` parses JSX using the installed TypeScript compiler. It rejects new native controls/dialogs outside the primitive layer and the single documented vendored file. It also checks announcement ownership, CSS/TypeScript color parity, required state rules and the reference route. It runs inside `npm run build`.

`npm run design-qa` checks token/icon/elevation conventions. `src/theme/contrast.test.ts` validates text and state contrast. `src/components/ui/states.test.tsx` exercises busy actions, error association, read-only/disabled fields, keyboard choices, switches, feedback, progress bounds and modal focus. Existing feature tests continue to verify application behavior.

No test suite certifies every assistive-technology/browser combination. Service-only states cannot be exercised against a real backend in this local demo. Credentials, authentication, storage and generation-service architecture were not changed by this design-system pass.

The parent `node design-tokens/sync.mjs --check` is a cross-application check. It currently reports the unrelated unmanaged Web `error-ink` token and a Flutter generated-palette mirror needing the additive Studio palette keys. The admin mapping itself has no reported drift. Do not run the unscoped writing command as part of an admin-only pass; reconcile other application changes in their own checkouts.
