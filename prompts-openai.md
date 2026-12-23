# ForkThis! master prompts: OpenAI

Recreates the 11 images in the Fast Hacks & Recipes catalog (18 December 2026). Every prompt is complete: copy one block and paste it.

## Settings

- **ChatGPT:** paste the prompt and ask for a square image.
- **API:** current GPT Image model, `size: 1024x1024`, `quality: high`. Use the image *edit* endpoint when attaching a reference.
- Generate 3 or 4 versions and pick the best. Fix small faults with a follow-up such as "Change only the sauce packet. Keep everything else the same."

## Closest match: attach the original

Text alone gives you the same dish, angle and style, but not an identical picture. To get closer, attach the matching file from `reference-images/` and put this above the dish prompt:

```text
Use the attached image as the reference for composition, camera angle, crop, lighting, background and food styling. Recreate it as closely as possible as a new photograph. Keep the same number of items in the same positions. Do not add or remove anything.
```

## Master template for new dishes

Replace everything in [brackets]. Leave the rest alone, as it keeps the set consistent.

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
[dish name and container], presented in [SETTING: plain, unbranded restaurant takeout packaging / simple, handmade-looking ceramic tableware].

COMPOSITION
Square 1:1 frame. [Where each item sits, how much of the frame it fills, what is left empty.] The food and its container stay fully inside the frame.

CAMERA
[CAMERA: angle and height]. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
[Each visible ingredient with its colour, texture and cut.]

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
[exact counts; anything that must not appear]. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

## Fast Hacks

### FH-01 Crunchy Tacos with Fajita Veggies & Double Chicken

Reference: `reference-images/fh-01-chipotle-crunchy-tacos.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
Three crunchy yellow corn taco shells filled with double grilled chicken and fajita vegetables, presented in plain, unbranded restaurant takeout packaging.

COMPOSITION
Square 1:1 frame. The three tacos stand upright side by side, open ends up and tilted toward the camera, slightly right of the middle of a crumpled sheet of silver foil. The foil spans nearly the full frame width. Two small clear plastic cups sit together at the left edge of the foil: chunky red tomato salsa behind, white sour cream with a soft swirl in front. Empty grey space above and below. The food and its container stay fully inside the frame.

CAMERA
Front view, camera raised about 35 to 45 degrees so the open taco tops and the foil surface are both visible. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Narrow, thin, ridged-edge shells. Charred bite-size grilled chicken chunks, strips of red and green pepper, translucent sauteed onion, scattered corn kernels, shredded pale green lettuce and diced tomato salsa on top. Each taco is filled differently.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly three tacos; exactly two sauce cups, both on the left. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### FH-02 Hot Honey Chicken Strips with Kale Crunch Salad

Reference: `reference-images/fh-02-hot-honey-chicken-strips.png`

> **To match the "Hot Honey" name:** replace the sauce sentence with: *The packet is transparent plastic with crimped edges, holding thick, glossy, translucent golden-amber hot honey with tiny red chilli flakes.* The prompt below recreates the catalog image as it is, with orange-red sauce.

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
Three breaded fried chicken strips in an open takeout carton, with a kale salad and one sauce packet, presented in plain, unbranded restaurant takeout packaging.

COMPOSITION
Square 1:1 frame. An open white rectangular paperboard carton fills the left half of the frame, its empty flat lid folded up toward the top and its base below. The three strips lie in the base: one vertical on the left, two roughly horizontal and stacked on the right. A round white bowl of kale salad sits at the upper right. One clear sauce packet lies below the bowl, tilted slightly clockwise. The food and its container stay fully inside the frame.

CAMERA
Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Craggy, deep golden-orange crispy breading. Salad of chopped curly green kale, thin pale cabbage shreds and a few sliced almonds. The packet is transparent plastic with crimped edges, holding smooth translucent orange-red sauce.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly three chicken strips; exactly one sauce packet; carton lid empty and unprinted. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### FH-03 Grilled Chicken Wrap with Bacon, Pickles & Onions

Reference: `reference-images/fh-03-grilled-chicken-wrap.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
One grilled chicken wrap cut cleanly into two halves, presented in plain, unbranded restaurant takeout packaging.

COMPOSITION
Square 1:1 frame. The two halves nearly fill the frame. The rear half is at the upper left, leaning diagonally with its cut face toward the lower right. The front half lies at the lower right, overlapping it slightly, its cut face to the camera. The uncut ends are wrapped in plain white deli paper. The food and its container stay fully inside the frame.

CAMERA
Front/side view, camera about 25 to 35 degrees above the surface, both cut faces toward the camera. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Soft flour tortilla with light brown griddle spots. Tightly packed filling: thick slices of white grilled chicken with charred edges, crisp reddish bacon, crinkle-cut green pickle slices, raw white onion strips and shredded pale green lettuce.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly two halves of the same wrap; both cut faces visible; paper plain white. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### FH-04 Cantina Chicken Bowl (Double Chicken, Potatoes & Cheese)

Reference: `reference-images/fh-04-cantina-chicken-bowl.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
A loaded shredded chicken and potato bowl in a round black plastic takeout bowl, presented in plain, unbranded restaurant takeout packaging.

COMPOSITION
Square 1:1 frame. One large round black bowl, centred, filling about 90 percent of the frame. Shredded chicken covers the lower and right side. Shredded lettuce is at the upper left, with diced tomato and purple cabbage running across the top. One dollop of sour cream sits just above and left of centre, with one scoop of guacamole touching it on the right. Golden potato cubes show around the edges. The food and its container stay fully inside the frame.

CAMERA
Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Moist, lightly seasoned shredded chicken in a double portion, crisp-edged golden diced potatoes, glossy orange melted cheese in uneven pools, shredded green lettuce, diced red tomato, thin purple cabbage, chunky guacamole. Toppings overlap and spill into each other.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
one bowl; one dollop of sour cream; one scoop of guacamole; no rice or beans visible. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### FH-05 Teriyaki Chicken Bowl with Super Greens & Rangoons

Reference: `reference-images/fh-05-teriyaki-chicken-bowl.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
A glazed teriyaki chicken and greens bowl with three fried rangoons on the side, presented in plain, unbranded restaurant takeout packaging.

COMPOSITION
Square 1:1 frame. A round black plastic takeout bowl sits left of centre, about two thirds of the frame wide. On its right, partly tucked behind the bowl, is a plain white paper liner with three rangoons in a loose vertical line. The food and its container stay fully inside the frame.

CAMERA
Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Sliced chicken thigh with a glossy dark amber teriyaki glaze and uneven caramelised browning, bright green broccoli florets, dark curly kale and wilted pale green cabbage pieces, all mixed together. Rangoons are blistered golden fried wontons folded into pointed star shapes.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly three rangoons; one bowl; no rice or noodles visible. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

## Recipes

### RC-01 Chicken Pot Pie

Reference: `reference-images/rc-01-chicken-pot-pie.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
A single-serving chicken pot pie in a white fluted ceramic ramekin, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. One ramekin, centred, filling about 80 percent of the frame width. The crust is broken open at the front right, exposing the filling. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Domed, flaky, golden pastry with a rough crimped edge overhanging the rim, darker brown patches and torn edges. Filling of creamy pale sauce, chunks of white chicken, orange carrot cubes and green peas. A few baked-on drips on the rim.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
one white fluted ramekin; only one opening in the crust; no cutlery. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### RC-02 Cheeseburger Potato Bowl

Reference: `reference-images/rc-02-cheeseburger-potato-bowl.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
A cheeseburger potato bowl in a shallow ivory ceramic bowl, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. One wide shallow bowl, centred, filling about 90 percent of the frame width, its slightly uneven rim fully visible. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Rounded roasted potato chunks with soft irregular edges and browned skins, crumbled browned ground beef, orange cheddar melted unevenly over both, and a few crinkle-edged green pickle slices: one at the back, one at the left, two overlapping right of centre.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly four pickle slices; no bun, lettuce, tomato or sauce drizzle. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### RC-03 Cheesy Baked Chicken Breast

Reference: `reference-images/rc-03-cheesy-baked-chicken.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
One cheesy baked chicken breast on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. One round plate with a low raised rim, filling about 95 percent of the frame width. The whole chicken breast lies diagonally across the centre, from lower left to upper right. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Browned, seasoned chicken breast with specks of black pepper and herbs, covered in melted pale cheese with blistered golden-brown spots and uneven dripping edges. A thin, translucent golden pan sauce pools irregularly around it.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
one whole, unsliced chicken breast; no green garnish; no side dishes. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### RC-04 Chocolate Chip Oat Muffins

Reference: `reference-images/rc-04-chocolate-chip-oat-muffins.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
Three chocolate chip oat muffins on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. Three muffins grouped on the left and upper part of the plate: one upright at the front left, one upright behind it, and one on the right tipped onto its side against the others. The front right of the plate is empty. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Golden-brown craggy domed tops, darker orange-brown baked sides, chocolate chips embedded in the crumb and slightly melted, whole rolled oats scattered at random. Each muffin has a different shape.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly three muffins; no paper liners; no crumbs or loose chips on the plate. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### RC-05 Salisbury Steak with Mashed Potatoes

Reference: `reference-images/rc-05-salisbury-steak.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
Two Salisbury steak patties in mushroom gravy with mashed potatoes on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. One round plate filling about 95 percent of the frame width. Two oval patties sit on the left and centre, one behind the other. A rough mound of mashed potatoes is at the upper right. Gravy pools across the front of the plate. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Seared, coarse-textured browned beef patties, glossy brown gravy with sliced mushrooms and soft translucent onions, creamy pale yellow mash with rough peaks, a little black pepper and gravy running onto its edge. A light scatter of chopped parsley.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
exactly two patties; no other vegetables; no cutlery. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```

### RC-06 Creamy Chicken Curry with Naan

Reference: `reference-images/rc-06-creamy-chicken-curry.png`

```text
Create a photorealistic commercial food photograph for a recipe app.

SUBJECT
A creamy orange chicken curry in an ivory ceramic bowl with torn naan, presented in simple, handmade-looking ceramic tableware.

COMPOSITION
Square 1:1 frame. One wide bowl filling about 95 percent of the frame width. Torn pieces of naan rest against the upper left rim, rising above it and dipping into the curry. One small dollop of white yogurt sits right of centre. The food and its container stay fully inside the frame.

CAMERA
Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Natural 70mm-equivalent perspective, food in sharp focus from front to back.

FOOD DETAIL
Chunky chicken pieces partly submerged in thick orange curry with small pools of reddish oil at the edges. Soft naan with charred blisters and ragged torn edges. A few scattered cilantro leaves.

BACKGROUND AND LIGHT
Seamless, smooth neutral light grey studio surface, about #D8D8D8 on the left easing to about #C8C8C8 on the right, with no visible horizon. One large soft light from the upper left. Soft contact shadow falling to the lower right. Neutral white balance, true-to-life colour, moderate contrast.

REALISM
Looks like real, freshly made food: varied browning, irregular shapes, natural overlap. Not glossy CGI, not symmetrical, not arranged in a pattern.

MUST BE TRUE
one bowl; one dollop of yogurt; no rice; naan only at the upper left. No text, logos, brand marks, watermarks, hands, cutlery, napkins or extra props.
```
