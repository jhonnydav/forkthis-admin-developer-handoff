# ForkThis studio prompt QA

**What this checks:** repeatable offline compiler and adapter behavior, not the contents of a generated image. No external generation, real credentials or paid API calls. Uses Python 3 (Pillow needed by the adapter check), Node and the candidate's existing TypeScript dev dependency. Run with the isolated Admin checkout as the final argument:

    python3 check.py "/path/to/admin"
    python3 providers.py "/path/to/admin"

- `cases.json`: 12 synthetic approved orders. Each includes its intended visible result; use these as the human review rubric for a first-output image evaluation alongside the automated checks.
- `probe.cjs` / `check.py`: compile the 12 orders through the standalone and Admin TypeScript builders and the portable Python port; inspect the actual returned texts and six ambiguous dish-form classifications.
- `providers.py`: intercept provider requests in-process, with sockets disabled; covers 4 HTTP formats, edits and generation, fallback, override and a loopback broker. A 64×64 synthetic swatch is used only as a fake successful image payload. A prompt test or corner-pixel check cannot establish visual quality, uniformity of the whole photo, or safe food handling.

**When running a later visual pilot:** use only the order's approved inventory and a single first output per case; do not cherry-pick or count a regeneration as success. Score inventory/portions, number and containment of external side vessels, air gap to main packaging, incorporated sauce, viewpoint, frame/crop, backdrop/light and unbranded presentation. Record failures separately, and whether a targeted edit preserves unaffected details. Report count passed on the first attempt and the actual model/version. An image is never evidence of allergen safety or real kitchen separation.
