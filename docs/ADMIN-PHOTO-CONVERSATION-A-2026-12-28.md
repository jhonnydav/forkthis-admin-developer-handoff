# Admin photo creation — approved option A

Applied the approved conversation-first design to the inline Photo step for both Recipe and Fast Food Hack. Generated candidates and refinements are embedded in chronological messages, with explicit View, Download, Save, Edit and Use image controls. A single result becomes the next edit reference without applying the dish photo; multiple candidates remain explicit. Actual asset identities and source filenames persist through refinement history, including restore; only Use image updates the card draft. The model/ratio/count controls open from the composer rather than a modal, with keyboard dismissal and visible focus. The compact navigation rail and step progress stay visible; duplicate header copy is minimized.

The standalone Image Studio selection/refinement sequence is not replaced by this inline design. Existing draft-scope, generation/restore/save/apply and card-review behavior is retained. The local review uses sample image data, not live model calls or production publishing.

Verification: typecheck passed; original focused suite 29 passed and extended selection suite 7 passed (two new full creator tests for recipe/hack). Actual local Chromium creation walkthroughs passed on recipe and hack at 390 and 1440 widths; external calls blocked, generation/edit sample, image viewer, composer model popover, explicit apply and 68px desktop rail verified.

Local review: http://127.0.0.1:5294/content?create=1
