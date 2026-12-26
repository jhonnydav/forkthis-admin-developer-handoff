# ForkThis Admin · Developer handoff

This source snapshot contains the content library, guided recipe and Fast Hack creator, bulk PDF/image import, and Image Studio. It does not contain the private repository history, production credentials, or the original artwork.

## Run locally

Use Node.js 24 and run `npm ci`, then `npm run dev`. Open the loopback URL and choose **Open local workspace**. The content library starts empty. Import a test PDF or create a draft manually. Drafts and photos stay in your browser; nothing is published to the consumer app.

## Current review

The [Admin design review](https://forkthis-admin-review.vercel.app/content) contains sample data and simulated image editing. An explicit `VITE_FORKTHIS_HOSTED_REVIEW=true VITE_FORKTHIS_FLOW_DEMO=true` build allows only that exact HTTPS review origin to open its synthetic, browser-local workspace; no real authentication, backend service, or consumer publication is enabled. Every other hosted build stays locked until production authentication is integrated. Original artwork and the hosted demo photo library are intentionally not in this source snapshot.

The latest Create flow supports searching existing recipes and Fast Food Hacks as templates without editing the source entry. The analytics filter is labeled Devices; existing query parameters remain unchanged.

## Integration work before a production deployment

- **Auth and authorization:** Ordinary hosted builds intentionally deny entry; the designated static design review is synthetic only. Wire the organization's identity provider to a server-validated session and enforce roles on every server operation. See [production auth handoff](docs/production-auth-handoff.md). No demo password or password-reset route is enabled.
- **Storage and publishing:** Replace local browser data with shared persistence and audited publishing APIs. There is no live consumer sync from this snapshot.
- **Image generation:** Off by default. Wire an authenticated server broker compatible with the contract in `src/lib/imageProvider`. Never put provider secrets in a Vite variable. Keep draft, preview, and permanent storage separate, and preserve the approval gate.
- **Nutrition and analytics:** Ingredient estimates are from a small starter reference; replace them with an authoritative source before release. The analytics screens use synthetic fixtures and are not production reporting.
- **Assets:** Reconnect approved branded and food artwork before release. Public copies do not ship the original image files.

`npm run build` checks TypeScript and the design system before bundling. `npm test` runs the development suite. Generated analytics and demo-provider fixtures remain for tests; they are not account credentials or production data.
