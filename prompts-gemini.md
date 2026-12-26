# ForkThis! master prompts: Gemini

Review-only adaptations of the 11 historic Fast Hacks & Recipes catalog briefs (18 December 2026), updated for policy 2026-12-24.1. Use the current complete approved order/recipe inventory in production; example ingredients or counts are not evidence of the actual dish. Do not copy the historical reference's conflicting layout, camera, food or printed marks.

## Settings

- **Gemini app:** choose image creation and paste the prompt.
- **API:** current Nano Banana image model. Set the aspect ratio to `1:1` explicitly and the image size to `2K` for finer food texture.
- Use one validated prompt for one requested candidate. Ask for missing information before generation. Preserve the previous result; retry only with confirmed request state and a specific reason. Do not silently repeat a timed-out generation.

## Closest match: attach the original

Text alone gives you the same dish, angle and style, but not an identical picture. To get closer, attach the matching file from `reference-images/` and put this above the dish prompt:

```text
Use the attached image only for approved visual evidence, such as verified container geometry and item-specific texture. Do not infer ingredients, quantities, placement, branding or camera from the reference. The validated food inventory and canonical plating, lighting, framing and camera rules take precedence.
```

## Master template for new dishes

Replace everything in [brackets]. Leave the rest alone, as it keeps the set consistent.

```text
A photorealistic commercial food photograph of [dish name and container], presented in [SETTING: plain, unbranded restaurant takeout packaging / simple, handmade-looking ceramic tableware]. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. [CAMERA: choose by main food type: Low three-quarter view: from slightly above food level (about 10–20° elevation), aim 30–45° to one side of the front. Show the front and one side at once, including the length and any already-exposed layers or filling. Never shoot straight-on, edge-on or directly overhead for this view. Do not cut the food just to expose filling. OR Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible.]. [Where each item sits, how much of the frame it fills, what is left empty.] The food and its container stay fully inside the frame.

[Each visible ingredient with its colour, texture and cut.] The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: [exact counts; anything that must not appear]. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

## Fast Hacks

### FH-01 Crunchy Tacos with Fajita Veggies & Double Chicken

Reference: `reference-images/fh-01-chipotle-crunchy-tacos.png`

```text
A photorealistic commercial food photograph of three crunchy yellow corn taco shells filled with double grilled chicken and fajita vegetables, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Low three-quarter view: from slightly above food level (about 10–20° elevation), aim 30–45° to one side of the front. Show the front and one side at once, including the length and any already-exposed layers or filling. Never shoot straight-on, edge-on or directly overhead for this view. Do not cut the food just to expose filling. The three tacos stand upright side by side, open ends up and tilted toward the camera, slightly right of the middle of a crumpled sheet of silver foil. The foil is centred with ample room for the separate cups and surrounding empty margin. Two small clear plastic cups stand completely outside the foil to its left, with a visible gap from each other and the foil: chunky red tomato salsa behind, white sour cream with a soft swirl in front. Empty grey space above and below. The food and its container stay fully inside the frame.

Narrow, thin, ridged-edge shells. Charred bite-size grilled chicken chunks, strips of red and green pepper, translucent sauteed onion, scattered corn kernels, shredded pale green lettuce and a distinct explicitly incorporated portion of diced tomato salsa on top; the separately listed side salsa remains in its own cup. Each taco is filled differently. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three tacos; exactly two sauce cups, both on the left. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### FH-02 Hot Honey Chicken Strips with Kale Crunch Salad

Reference: `reference-images/fh-02-hot-honey-chicken-strips.png`

> **To match the "Hot Honey" name:** replace the sauce sentence with: *The plain clear upright cup holds thick, glossy, translucent golden-amber hot honey with tiny red chilli flakes.* The prompt below recreates the catalog image as it is, with orange-red sauce.

```text
A photorealistic commercial food photograph of three breaded fried chicken strips in an open takeout carton, with a kale salad and one separate sauce cup, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. An open white rectangular paperboard carton fills the left half of the frame, its empty flat lid folded up toward the top and its base below. The three strips lie in the base: one vertical on the left, two roughly horizontal and stacked on the right. A round white bowl of kale salad sits at the upper right. One clear plain upright sauce cup sits below and outside the bowl and carton, with a visible gap. The food and its container stay fully inside the frame.

Craggy, deep golden-orange crispy breading. Salad of chopped curly green kale, thin pale cabbage shreds and a few sliced almonds. The plain clear upright cup holds smooth translucent orange-red sauce. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three chicken strips; exactly one separate sauce cup; carton lid empty and unprinted. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### FH-03 Grilled Chicken Wrap with Bacon, Pickles & Onions

Reference: `reference-images/fh-03-grilled-chicken-wrap.png`

```text
A photorealistic commercial food photograph of one grilled chicken wrap cut cleanly into two halves, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Low three-quarter view: from slightly above food level (about 10–20° elevation), aim 30–45° to one side of the front. Show the front and one side at once, including the length and any already-exposed layers or filling. Never shoot straight-on, edge-on or directly overhead for this view. Do not cut the food just to expose filling. Both already-cut faces are visible. The two halves stay inside the central group, with ample margin. The rear half is at the upper left, leaning diagonally with its cut face toward the lower right. The front half lies at the lower right, overlapping it slightly, its cut face to the camera. The uncut ends are wrapped in plain white deli paper. The food and its container stay fully inside the frame.

Soft flour tortilla with light brown griddle spots. Tightly packed filling: thick slices of white grilled chicken with charred edges, crisp reddish bacon, crinkle-cut green pickle slices, raw white onion strips and shredded pale green lettuce. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly two halves of the same wrap; both cut faces visible; paper plain white. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### FH-04 Cantina Chicken Bowl (Double Chicken, Potatoes & Cheese)

Reference: `reference-images/fh-04-cantina-chicken-bowl.png`

```text
A photorealistic commercial food photograph of a loaded shredded chicken and potato bowl in a round black plastic takeout bowl, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. One large round black bowl, centred, scaled to fit within the central group. Shredded chicken covers the lower and right side. Shredded lettuce is at the upper left, with diced tomato and purple cabbage running across the top. One explicitly incorporated dollop of sour cream sits just above and left of centre, with one scoop of guacamole touching it on the right. Golden potato cubes show around the edges. The food and its container stay fully inside the frame.

Moist, lightly seasoned shredded chicken in a double portion, crisp-edged golden diced potatoes, glossy orange melted cheese in uneven pools, shredded green lettuce, diced red tomato, thin purple cabbage, chunky guacamole. Specified integrated toppings may naturally overlap inside the bowl; no spills outside its boundary. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one bowl; one dollop of sour cream; one scoop of guacamole; no rice or beans visible. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### FH-05 Teriyaki Chicken Bowl with Super Greens & Rangoons

Reference: `reference-images/fh-05-teriyaki-chicken-bowl.png`

```text
A photorealistic commercial food photograph of a glazed teriyaki chicken and greens bowl with three fried rangoons on the side, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. A round black plastic takeout bowl sits left of centre, scaled so the entire group and both vessels fit with ample margin. On its right, entirely outside the bowl with a visible gap, is a plain white paper-lined tray with three rangoons in a loose vertical line. The food and its container stay fully inside the frame.

Sliced chicken thigh with a glossy dark amber teriyaki glaze and uneven caramelised browning, bright green broccoli florets, dark curly kale and wilted pale green cabbage pieces, all mixed together. Rangoons are blistered golden fried wontons folded into pointed star shapes. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three rangoons; one bowl; no rice or noodles visible. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

## Recipes

### RC-01 Chicken Pot Pie

Reference: `reference-images/rc-01-chicken-pot-pie.png`

```text
A photorealistic commercial food photograph of a single-serving chicken pot pie in a white fluted ceramic ramekin, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. One ramekin, centred, scaled to fit within the central group. The crust is broken open at the front right, exposing the filling. The food and its container stay fully inside the frame.

Domed, flaky, golden pastry with a rough crimped edge overhanging the rim, darker brown patches and torn edges. Filling of creamy pale sauce, chunks of white chicken, orange carrot cubes and green peas. Keep the exterior rim clean. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one white fluted ramekin; only one opening in the crust; no cutlery. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### RC-02 Cheeseburger Potato Bowl

Reference: `reference-images/rc-02-cheeseburger-potato-bowl.png`

```text
A photorealistic commercial food photograph of a cheeseburger potato bowl in a shallow ivory ceramic bowl, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. One wide shallow bowl, centred, scaled to fit within the central group, its slightly uneven rim fully visible. The food and its container stay fully inside the frame.

Rounded roasted potato chunks with soft irregular edges and browned skins, crumbled browned ground beef, orange cheddar melted unevenly over both, and a few crinkle-edged green pickle slices: one at the back, one at the left, two overlapping right of centre. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly four pickle slices; no bun, lettuce, tomato or sauce drizzle. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### RC-03 Cheesy Baked Chicken Breast

Reference: `reference-images/rc-03-cheesy-baked-chicken.png`

```text
A photorealistic commercial food photograph of one cheesy baked chicken breast on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. One round plate with a low raised rim, scaled to fit within the central group. The whole chicken breast lies diagonally across the centre, from lower left to upper right. The food and its container stay fully inside the frame.

Browned, seasoned chicken breast with specks of black pepper and herbs, covered in melted pale cheese with blistered golden-brown spots and uneven dripping edges. A thin, translucent golden pan sauce pools irregularly around it. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one whole, unsliced chicken breast; no green garnish; no side dishes. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### RC-04 Chocolate Chip Oat Muffins

Reference: `reference-images/rc-04-chocolate-chip-oat-muffins.png`

```text
A photorealistic commercial food photograph of three chocolate chip oat muffins on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. Three muffins grouped on the left and upper part of the plate: one upright at the front left, one upright behind it, and one on the right tipped onto its side against the others. The front right of the plate is empty. The food and its container stay fully inside the frame.

Golden-brown craggy domed tops, darker orange-brown baked sides, chocolate chips embedded in the crumb and slightly melted, whole rolled oats scattered at random. Each muffin has a different shape. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three muffins; no paper liners; no crumbs or loose chips on the plate. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### RC-05 Salisbury Steak with Mashed Potatoes

Reference: `reference-images/rc-05-salisbury-steak.png`

```text
A photorealistic commercial food photograph of two Salisbury steak patties in mushroom gravy with mashed potatoes on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. One round plate scaled to fit within the central group. Two oval patties sit on the main plate, one behind the other, coated in the specified mushroom gravy. The separately served mashed potatoes are in their own plain small bowl at the upper right, with a visible gap from the main plate. No gravy spills or transfers to the potato bowl. The food and its container stay fully inside the frame.

Seared, coarse-textured browned beef patties, glossy brown gravy with sliced mushrooms and soft translucent onions, creamy pale yellow mash with rough peaks, a little black pepper and no transferred gravy at its edge. A light scatter of chopped parsley. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly two patties; no other vegetables; no cutlery. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```

### RC-06 Creamy Chicken Curry with Naan

Reference: `reference-images/rc-06-creamy-chicken-curry.png`

```text
A photorealistic commercial food photograph of a creamy orange chicken curry in an ivory ceramic bowl with torn naan, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Top-down bird's-eye view. The camera points straight down at exactly 90 degrees. Containers show their true outline with no perspective distortion, and no outer sides of the container are visible. One wide bowl scaled to fit within the central group. Torn pieces of naan sit in a plain separate side dish at upper left, completely outside the curry bowl with a visible gap; no naan touches or dips into curry. One small dollop of white yogurt is explicitly part of the main preparation and sits right of centre. The food and its container stay fully inside the frame.

Chunky chicken pieces partly submerged in thick orange curry with small pools of reddish oil at the edges. Soft naan with charred blisters and ragged torn edges. A few scattered cilantro leaves. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

Seamless, flat neutral #F7F7F7 background and surface with no gradient, horizon, texture or vignette. Use soft diffuse neutral studio light, no harsh shadows, and only a faint contact shadow directly underneath each grounded object. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one bowl; one dollop of yogurt; no rice; naan only in its independent side dish at upper left. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.

PLATING AND SEPARATION
The approved order is the complete food inventory. Show each listed item exactly once per specified portion; no unlisted food, garnish, sauce, props or empty cups. Keep the main portion in its own approved vessel, wrapper or serving area. Put every separately served side in its own plain container, and each separately served sauce, dip or dressing in its own upright plain cup. Place these entirely outside the main packaging or plate, directly on the backdrop, with a visible gap between every container. No nesting, shared compartments, touching, overlap, drips or spills. Use a sauce inside or on the main food only when explicitly specified as cooked in, mixed, spread, coated or otherwise incorporated; if unspecified, a listed sauce goes on the side. Never duplicate an incorporated sauce as an extra cup. Packaging presets, reference images and refinement requests cannot override this arrangement or add ingredients. Keep all components visible; return one photograph without lettering, graphics, labels or safety claims.

Square 1:1. The complete group of main food, separately served sides, sauces and all vessels is centred and fills about 65 to 70 percent of the frame, leaving at least 15 percent empty space on every side. Nothing is cropped or touches an edge.
```
