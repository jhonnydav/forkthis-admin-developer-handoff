# ForkThis Image Studio: single-dish pilot

This work is based on the PRD, Design & UI Handoff, and Engineering & Codebase Handoff supplied Dec 14. It extends the existing Vite admin and provider interface instead of replacing it with a separate Next.js app.

## Try the workflow

1. Open the Image catalogue at `/studio` and pick a recipe or Fast Hack. The desk puts the photo brief, contact sheet, and review tools together. Confirm the prefilled dish name, visible ingredients (when recorded), vessel, and camera.
2. Select Square or Portrait and 1K, 2K, or 4K. Generate four options. Failed options can be retried individually; successful options stay put.
3. Choose from the contact sheet and compare two options if needed. Continue to Refine to request a plain-language edit or skip directly to final review. Refine shows the requests and their resulting batches for the current session. Generated and uploaded options are passed into the edit as the reference image. Static seed artwork is used only as visual context in the UI, not uploaded automatically.
4. Check the outer white perimeter and visual checklist. Download the PNG if desired, or approve through the existing admin flow. A candidate which fails the outer-edge check cannot be approved. The check does not certify the entire background, packaging, ingredients or camera angle; these still need human review.

Image generation is disabled by default in the developer handoff. The demo provider is for automated tests only. No generated placeholder can be approved as a real photo. Format and resolution are requests sent to the live model, not promises about demo image dimensions.

## Local live-provider setup (no production exposure)

- Python with Pillow from `backend/requirements.txt`. Start the broker with `python3 backend/studio.py` after setting `GEMINI_API_KEY` **only in the broker's environment** (not in Vite or a checked-in file). Configure billing/quota in the owning Google project before a live test.
- In another terminal run `VITE_IMAGE_API_URL=/api/studio/generate npm run dev -- --host 127.0.0.1 --port 5201 --strictPort`. The dev proxy forwards this path to the local broker at port 8766.
- Optional: Set `FORKTHIS_STUDIO_REFERENCE_DIR` to a vetted local folder containing `lighting-side.png`, `lighting-overhead.png`, `recipe-side.png`, `recipe-overhead.png`, `fast-hack-side.png`, and `fast-hack-overhead.png`. Only existing files are attached; the model otherwise receives the written rules and any selected/uploaded asset. The filenames in the handoff are a vault inventory, not evidence that all image files are provisioned.
- A run may incur up to four provider calls; partial runs keep usable images. The broker does not automatically repeat a billable call following a timeout or rate limit. Browser cancellation can discard the response but does not guarantee that a provider already processing a request will stop or waive charges.
- The model adapter uses Google's [Gemini image generation API](https://ai.google.dev/gemini-api/docs/image-generation). Variant labels are local audit identifiers; deterministic provider seeds are not assumed.

## Pilot acceptance and outstanding deployment work

- Use one recipe bowl and one Fast Hack sandwich to verify 90° / 0°, consistent vessel, all four outputs, a selected-photo edit, and actual card crop.
- The docs differ on 4:3 vs 1:1/4:5, PNG vs WebP, and some chain-specific vessel examples. The new workbench offers 1:1 and 4:5 PNG, and keeps the legacy provider default at 4:3 elsewhere. The dish/form determines the angle, separate from the chain. Keep unbranded packaging even when the selected preset is chain-specific.
- Before shared use: connect actual editor authentication, add server-side per-user quotas, provision and review the reference vault, and validate live output in the owner's model account. Bulk CSV queue, ZIP/WebP export and a durable asset store remain separate work.
