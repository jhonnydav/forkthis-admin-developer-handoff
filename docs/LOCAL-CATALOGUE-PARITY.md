# Local catalogue publication proof

**Goal:** one Admin review decision changes the same public-facing dish on the Web and Flutter previews. This is a local QA bridge, not a production integration or account system.

## Try it

1. Start the existing Admin creation-review preview (Vite config `vite.creation-review.config.ts`, loopback port 5294). Open [Test a catalogue publication](http://127.0.0.1:5294/local-parity), then **Open local workspace** if prompted.
2. **Create test recipe** or **Create test Fast Hack** creates and submits a synthetic dish. The first Fast Hack is Citrus Chicken Order; a fresh suffix distinguishes subsequent runs. It neither resets other drafts nor imports anyone’s existing records. In the regular Review workspace, **Approve** does not publish; select **Publish** separately. If local publication fails, the Admin decision remains saved and **Retry sync** retries only that decision. After refreshing the page, **Sync local preview** can reassert the item’s current published/unpublished state.
3. Refresh the connected local Web and Flutter catalogues. Match the dish by its unique ID/title. Check ingredients and steps, 420 kcal, 12 g protein, unknown carbs, 0 g fat, and the same catalogue picture. A local QA sample already published by the automated walkthrough is named **Citrus Rice Bowl**, id `parity-citrus-bowl`. A second published fixture, **Citrus Chicken Order**, id `parity-citrus-hack`, belongs to Citrus Kitchen, has two ordering instructions (no cooking steps), 360 kcal, unknown protein, 40 g carbs and 0 g fat.
4. Unpublishing the synthetic item removes it from the feed. A consumer which has already loaded a catalogue must refresh or re-fetch to see the new version. Audit tests also exercise withdraw then republish.

## Scope and trust boundary

- `GET http://127.0.0.1:5294/__forkthis_demo/catalogue/v1` returns `{schemaVersion:1,items:[]}` (or published rows). No logged-in account, tracking logs, authors, settings, rejected or in-review records, or device gallery files are copied. The client calls the feed without credentials.
- Reserved record IDs must match `^parity-[a-z0-9][a-z0-9-]{0,62}$`. Ordinary records (including previously published ones) are **intentionally excluded by default**. During a localhost QA authoring session only, a newly saved test draft may be individually marked for export in Review. Its source ID stays private and stable projection ID is reserved-prefix. This uniquely identified fixture mechanism does not replace the real publishing API. A native device cannot use desktop loopback; the demonstrated Flutter connection targets the **local Flutter Web preview**, not the installed Play build.
- The dev server accepts writes only from its own loopback origin with a strictly shaped JSON body. Read origins are the loopback Admin (5294), Web (5181), and Flutter (5185) previews; non-browser local reads are supported. Synthetic publishing is not source of authority for any external app. No cloud requests or production credentials are used. Existing Admin UI permissions continue to govern the review actions.
- Persisted on the preview machine, atomically, in git-ignored `.local-parity/catalogue-v1.json`; ordinary Vite restart preserves results. Only the creation-review dev Vite configuration hosts these endpoints. Never expose or reverse-proxy them.
- Explicit DTO: published `id,kind,title,description,restaurant,imageUrl,nutrition,tags,ingredients,order,steps` plus `status:'published'`. Nutrients are optional values represented as number or null. Hack ordering remains separate from recipe steps. Missing asset yields null; for the local bridge only a known bundled `/img/figma-2026-10/<id>-1024.webp` is exposed. User uploads, data URLs, external links, generated private assets, and author metadata are never served via this feed.
- Production requires authenticated Admin mutation, server-enforced access and transitions, a shared canonical public-read projection (including image URLs and field presence), and an approved staging account/readback. Local results do **not** show that this wiring exists live. Real Admin and public endpoints use different DTOs from this test feed.

## Verification

- `npm run typecheck`
- `npm test -- --maxWorkers=2 src/lib/parityCatalogue.test.ts src/state/contentStore.test.ts src/screens/ReviewDetail.test.tsx` — 49 assertions/tests passed.
- Set `FORKTHIS_PLAYWRIGHT_MODULE` to an installed Playwright module if unavailable locally. Run `node scripts/qa-parity-catalogue.cjs` to exercise draft, submit, approve and publish/withdraw/republish and retain the one synthetic comparison fixture. Uses a fresh browser context only.
- `node scripts/qa-parity-retry.cjs` exercises the fixture maker and simulated synchronization failure/retry in a 390px browser. Only its temporary fixture is withdrawn.

- `node scripts/qa-parity-hack.cjs` creates the named synthetic Fast Hack through the fixture screen, proves approval alone does not publish, clicks Publish, and checks its restaurant, order lines, missing protein, explicit zero fat, and image readback. The recipe remains untouched.


## Opt in a newly authored synthetic dish

1. Open `/local-parity`, choose **Start QA authoring**. It opens the ordinary Create flow. Begin a **new** synthetic recipe or Fast Hack (no private details). Imported jobs, earlier drafts, and existing catalogue records are not eligible. The opt-in mode is per browser tab.
2. On that dish’s Review page, explicitly select **Share this synthetic dish…**. This defaults **off**, and approval alone publishes nothing. If a legacy nutrition field is zero, confirm an actual zero when known; otherwise it is exported as null, not an invented zero. Then approve and publish normally.
3. Refresh the connected clients to see the opaque stable `parity-opt-…` record. Publishing uses only the whitelisted presentation fields, never the source ID, local author or account data. A file from an upload/AI session is not published by this bridge unless it is an approved bundled resource. An absent preview image is honest.
4. **Unpublish test dish** removes it from the local feed; reopening and making edits retains its opt-in ID where the existing workflow supports editing. Use **End QA authoring** at `/local-parity` to make future drafts ineligible. Already opted-in dishes retain their individual publication lifecycle. No bulk export, automatic import of older records, or production relationship is implied.
5. `node scripts/qa-parity-opt-in.cjs` verifies closed-by-default access for an existing draft, a new QA draft’s unchecked opt-in, approval-only exclusion, the opaque ID, confirmed zero versus unknown, and withdrawal using the Review action. Its synthetic temporary record is removed.
