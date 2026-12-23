# ForkThis! master prompts: Gemini

Recreates the 11 images in the Fast Hacks & Recipes catalog (18 December 2026). Every prompt is complete: copy one block and paste it.

## Settings

- **Gemini app:** choose image creation and paste the prompt.
- **API:** current Nano Banana image model. Set the aspect ratio to `1:1` explicitly and the image size to `2K` for finer food texture.
- Generate 3 or 4 versions and pick the best. Fix small faults in the same chat, one change at a time, and say what must stay the same.

## Closest match: attach the original

Text alone gives you the same dish, angle and style, but not an identical picture. To get closer, attach the matching file from `reference-images/` and put this above the dish prompt:

```text
The attached image is the reference for composition, camera angle, crop, lighting, background and food styling. Recreate it as closely as possible as a new photograph. Keep the same number of items in the same positions. Do not add or remove anything.
```

## Master template for new dishes

Replace everything in [brackets]. Leave the rest alone, as it keeps the set consistent.

```text
A photorealistic commercial food photograph of [dish name and container], presented in [SETTING: plain, unbranded restaurant takeout packaging / simple, handmade-looking ceramic tableware]. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. [CAMERA: angle and height]. [Where each item sits, how much of the frame it fills, what is left empty.] The food and its container stay fully inside the frame.

[Each visible ingredient with its colour, texture and cut.] The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: [exact counts; anything that must not appear]. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

## Fast Hacks

### FH-01 Crunchy Tacos with Fajita Veggies & Double Chicken

Reference: `reference-images/fh-01-chipotle-crunchy-tacos.png`

```text
A photorealistic commercial food photograph of three crunchy yellow corn taco shells filled with double grilled chicken and fajita vegetables, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Front view, camera raised about 35 to 45 degrees so the open taco tops and the foil surface are both visible. The three tacos stand upright side by side, open ends up and tilted toward the camera, slightly right of the middle of a crumpled sheet of silver foil. The foil spans nearly the full frame width. Two small clear plastic cups sit together at the left edge of the foil: chunky red tomato salsa behind, white sour cream with a soft swirl in front. Empty grey space above and below. The food and its container stay fully inside the frame.

Narrow, thin, ridged-edge shells. Charred bite-size grilled chicken chunks, strips of red and green pepper, translucent sauteed onion, scattered corn kernels, shredded pale green lettuce and diced tomato salsa on top. Each taco is filled differently. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three tacos; exactly two sauce cups, both on the left. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### FH-02 Hot Honey Chicken Strips with Kale Crunch Salad

Reference: `reference-images/fh-02-hot-honey-chicken-strips.png`

> **To match the "Hot Honey" name:** replace the sauce sentence with: *The packet is transparent plastic with crimped edges, holding thick, glossy, translucent golden-amber hot honey with tiny red chilli flakes.* The prompt below recreates the catalog image as it is, with orange-red sauce.

```text
A photorealistic commercial food photograph of three breaded fried chicken strips in an open takeout carton, with a kale salad and one sauce packet, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. An open white rectangular paperboard carton fills the left half of the frame, its empty flat lid folded up toward the top and its base below. The three strips lie in the base: one vertical on the left, two roughly horizontal and stacked on the right. A round white bowl of kale salad sits at the upper right. One clear sauce packet lies below the bowl, tilted slightly clockwise. The food and its container stay fully inside the frame.

Craggy, deep golden-orange crispy breading. Salad of chopped curly green kale, thin pale cabbage shreds and a few sliced almonds. The packet is transparent plastic with crimped edges, holding smooth translucent orange-red sauce. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three chicken strips; exactly one sauce packet; carton lid empty and unprinted. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### FH-03 Grilled Chicken Wrap with Bacon, Pickles & Onions

Reference: `reference-images/fh-03-grilled-chicken-wrap.png`

```text
A photorealistic commercial food photograph of one grilled chicken wrap cut cleanly into two halves, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Front/side view, camera about 25 to 35 degrees above the surface, both cut faces toward the camera. The two halves nearly fill the frame. The rear half is at the upper left, leaning diagonally with its cut face toward the lower right. The front half lies at the lower right, overlapping it slightly, its cut face to the camera. The uncut ends are wrapped in plain white deli paper. The food and its container stay fully inside the frame.

Soft flour tortilla with light brown griddle spots. Tightly packed filling: thick slices of white grilled chicken with charred edges, crisp reddish bacon, crinkle-cut green pickle slices, raw white onion strips and shredded pale green lettuce. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly two halves of the same wrap; both cut faces visible; paper plain white. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### FH-04 Cantina Chicken Bowl (Double Chicken, Potatoes & Cheese)

Reference: `reference-images/fh-04-cantina-chicken-bowl.png`

```text
A photorealistic commercial food photograph of a loaded shredded chicken and potato bowl in a round black plastic takeout bowl, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. One large round black bowl, centred, filling about 90 percent of the frame. Shredded chicken covers the lower and right side. Shredded lettuce is at the upper left, with diced tomato and purple cabbage running across the top. One dollop of sour cream sits just above and left of centre, with one scoop of guacamole touching it on the right. Golden potato cubes show around the edges. The food and its container stay fully inside the frame.

Moist, lightly seasoned shredded chicken in a double portion, crisp-edged golden diced potatoes, glossy orange melted cheese in uneven pools, shredded green lettuce, diced red tomato, thin purple cabbage, chunky guacamole. Toppings overlap and spill into each other. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one bowl; one dollop of sour cream; one scoop of guacamole; no rice or beans visible. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### FH-05 Teriyaki Chicken Bowl with Super Greens & Rangoons

Reference: `reference-images/fh-05-teriyaki-chicken-bowl.png`

```text
A photorealistic commercial food photograph of a glazed teriyaki chicken and greens bowl with three fried rangoons on the side, presented in plain, unbranded restaurant takeout packaging. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Directly overhead, camera pointing straight down (90 degrees), no perspective tilt. A round black plastic takeout bowl sits left of centre, about two thirds of the frame wide. On its right, partly tucked behind the bowl, is a plain white paper liner with three rangoons in a loose vertical line. The food and its container stay fully inside the frame.

Sliced chicken thigh with a glossy dark amber teriyaki glaze and uneven caramelised browning, bright green broccoli florets, dark curly kale and wilted pale green cabbage pieces, all mixed together. Rangoons are blistered golden fried wontons folded into pointed star shapes. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three rangoons; one bowl; no rice or noodles visible. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

## Recipes

### RC-01 Chicken Pot Pie

Reference: `reference-images/rc-01-chicken-pot-pie.png`

```text
A photorealistic commercial food photograph of a single-serving chicken pot pie in a white fluted ceramic ramekin, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. One ramekin, centred, filling about 80 percent of the frame width. The crust is broken open at the front right, exposing the filling. The food and its container stay fully inside the frame.

Domed, flaky, golden pastry with a rough crimped edge overhanging the rim, darker brown patches and torn edges. Filling of creamy pale sauce, chunks of white chicken, orange carrot cubes and green peas. A few baked-on drips on the rim. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one white fluted ramekin; only one opening in the crust; no cutlery. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### RC-02 Cheeseburger Potato Bowl

Reference: `reference-images/rc-02-cheeseburger-potato-bowl.png`

```text
A photorealistic commercial food photograph of a cheeseburger potato bowl in a shallow ivory ceramic bowl, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. One wide shallow bowl, centred, filling about 90 percent of the frame width, its slightly uneven rim fully visible. The food and its container stay fully inside the frame.

Rounded roasted potato chunks with soft irregular edges and browned skins, crumbled browned ground beef, orange cheddar melted unevenly over both, and a few crinkle-edged green pickle slices: one at the back, one at the left, two overlapping right of centre. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly four pickle slices; no bun, lettuce, tomato or sauce drizzle. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### RC-03 Cheesy Baked Chicken Breast

Reference: `reference-images/rc-03-cheesy-baked-chicken.png`

```text
A photorealistic commercial food photograph of one cheesy baked chicken breast on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. One round plate with a low raised rim, filling about 95 percent of the frame width. The whole chicken breast lies diagonally across the centre, from lower left to upper right. The food and its container stay fully inside the frame.

Browned, seasoned chicken breast with specks of black pepper and herbs, covered in melted pale cheese with blistered golden-brown spots and uneven dripping edges. A thin, translucent golden pan sauce pools irregularly around it. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one whole, unsliced chicken breast; no green garnish; no side dishes. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### RC-04 Chocolate Chip Oat Muffins

Reference: `reference-images/rc-04-chocolate-chip-oat-muffins.png`

```text
A photorealistic commercial food photograph of three chocolate chip oat muffins on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. Three muffins grouped on the left and upper part of the plate: one upright at the front left, one upright behind it, and one on the right tipped onto its side against the others. The front right of the plate is empty. The food and its container stay fully inside the frame.

Golden-brown craggy domed tops, darker orange-brown baked sides, chocolate chips embedded in the crumb and slightly melted, whole rolled oats scattered at random. Each muffin has a different shape. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly three muffins; no paper liners; no crumbs or loose chips on the plate. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### RC-05 Salisbury Steak with Mashed Potatoes

Reference: `reference-images/rc-05-salisbury-steak.png`

```text
A photorealistic commercial food photograph of two Salisbury steak patties in mushroom gravy with mashed potatoes on a round ivory ceramic plate, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. One round plate filling about 95 percent of the frame width. Two oval patties sit on the left and centre, one behind the other. A rough mound of mashed potatoes is at the upper right. Gravy pools across the front of the plate. The food and its container stay fully inside the frame.

Seared, coarse-textured browned beef patties, glossy brown gravy with sliced mushrooms and soft translucent onions, creamy pale yellow mash with rough peaks, a little black pepper and gravy running onto its edge. A light scatter of chopped parsley. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: exactly two patties; no other vegetables; no cutlery. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```

### RC-06 Creamy Chicken Curry with Naan

Reference: `reference-images/rc-06-creamy-chicken-curry.png`

```text
A photorealistic commercial food photograph of a creamy orange chicken curry in an ivory ceramic bowl with torn naan, presented in simple, handmade-looking ceramic tableware. It should look like a real dish photographed in a studio for a recipe app.

The framing is a square 1:1 image. Elevated three-quarter view, camera about 40 to 45 degrees above the surface. One wide bowl filling about 95 percent of the frame width. Torn pieces of naan rest against the upper left rim, rising above it and dipping into the curry. One small dollop of white yogurt sits right of centre. The food and its container stay fully inside the frame.

Chunky chicken pieces partly submerged in thick orange curry with small pools of reddish oil at the edges. Soft naan with charred blisters and ragged torn edges. A few scattered cilantro leaves. The food looks freshly made and natural, with varied browning, irregular shapes and casual overlap.

The dish sits alone on a seamless, smooth, neutral light grey studio surface that is slightly brighter on the left (about #D8D8D8) and slightly darker on the right (about #C8C8C8), with no visible horizon line. A single large softbox at the upper left gives soft directional light, and a gentle contact shadow falls to the lower right. White balance is neutral, colours are true to life, and the food is sharp from front to back, as if shot on a 70mm lens at f/11.

Follow these exactly: one bowl; one dollop of yogurt; no rice; naan only at the upper left. All packaging and tableware is blank and unbranded. The only things in the image are the items described above, with no text, watermark, hands, cutlery or napkins.
```
