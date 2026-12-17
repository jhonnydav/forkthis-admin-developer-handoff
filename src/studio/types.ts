export interface CameraPlate {
  angle_name: string;
  prompt_segment: string;
  plate_ref_file: string;
}

export interface RestaurantCategory {
  display_name: string;
  cuisine_type?: string;
  packaging_type: string;
  packaging_material?: string;
  packaging_color_signature?: string;
  default_camera_angle: string;
  negative_prompt?: string;
  style_instructions?: string;
}

export interface StudioConfig {
  studio_settings: {
    lighting: string;
    background: string;
    shot_fidelity: string;
  };
  camera_plates: Record<string, CameraPlate>;
  home_cook_plates: Record<string, string>;
  restaurants: Record<string, RestaurantCategory>;
  env_status?: {
    gemini_key_set: boolean;
    openai_key_set: boolean;
  };
}

export interface GenerationResult {
  image_url: string;
  filename: string;
  white_edge_verified: boolean;
  prompt_compiled: string;
  seed: number;
  duration_ms: number;
  metadata: {
    plate_reference_loaded: boolean;
    restaurant_reference_loaded: boolean;
    category: string;
    dish_type: string;
    camera_angle: string;
    aspect_ratio: string;
    resolution: string;
    output_format: string;
  };
}

export type ModelFormat =
  | "demo_mockup"
  | "gemini_imagen"
  | "gemini_native"
  | "openai_images"
  | "google_sdk"
  | "custom_json";

export type AuthMode =
  | "query_key"
  | "bearer"
  | "x_api_key"
  | "custom_header"
  | "none";

export interface ImageModelConfig {
  id: string;
  name: string;
  format: ModelFormat;
  endpoint: string;
  modelId: string;
  authMode: AuthMode;
  customHeaderName: string;
  apiKey: string;
  bodyTemplate: string;
  responsePath: string;
  builtin?: boolean;
}

export interface QsrRecord {
  id: number;
  chain_name: string;
  category: string;
  cuisine_type: string;
  item_name: string;
  dish_type: "restaurant" | "home_cook";
  camera_angle: "eye_level_0deg" | "overhead_90deg";
  angle_label: string;
  packaging_type: string;
  packaging_material: string;
  packaging_color: string;
  visual_description: string;
  style_instructions: string;
  negative_prompt: string;
  asset_filename: string;
  white_edge_verified: boolean;
  image_src?: string;
}

export const API_BASE =
  import.meta.env.VITE_FORKTHIS_FLOW_DEMO === "true" ? "/review-studio-api" : import.meta.env.VITE_STUDIO_API_URL || "http://127.0.0.1:8000";

export const STORAGE_KEY_MODELS = "forkthis_studio_image_models_v3";

export const DEFAULT_MODELS: ImageModelConfig[] = [
  {
    id: "preset_demo_mockup",
    name: "Studio Demo (Mockup Mode)",
    format: "demo_mockup",
    endpoint: "",
    modelId: "forkthis-studio-mockup",
    authMode: "none",
    customHeaderName: "",
    apiKey: "",
    bodyTemplate: "",
    responsePath: "",
    builtin: true,
  },
  {
    id: "preset_nano_banana_3",
    name: "Nano Banana 3 (Gemini SDK)",
    format: "google_sdk",
    endpoint: "",
    modelId: "gemini-nano-banana-3",
    authMode: "query_key",
    customHeaderName: "",
    apiKey: "",
    bodyTemplate: "",
    responsePath: "",
    builtin: true,
  },
  {
    id: "preset_gemini_imagen",
    name: "Google Imagen 3 (Gemini API)",
    format: "gemini_imagen",
    endpoint:
      "https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict",
    modelId: "imagen-3.0-generate-002",
    authMode: "query_key",
    customHeaderName: "",
    apiKey: "",
    bodyTemplate: "",
    responsePath: "",
    builtin: true,
  },
  {
    id: "preset_gemini_native",
    name: "Gemini 2.5 Flash Image",
    format: "gemini_native",
    endpoint:
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent",
    modelId: "gemini-2.5-flash-image-preview",
    authMode: "query_key",
    customHeaderName: "",
    apiKey: "",
    bodyTemplate: "",
    responsePath: "",
    builtin: true,
  },
  {
    id: "preset_openai_images",
    name: "OpenAI Images (gpt-image-1)",
    format: "openai_images",
    endpoint: "https://api.openai.com/v1/images/generations",
    modelId: "gpt-image-1",
    authMode: "bearer",
    customHeaderName: "",
    apiKey: "",
    bodyTemplate: "",
    responsePath: "",
    builtin: true,
  },
];

export interface SessionAsset extends GenerationResult {
  id: string;
  item_name: string;
  category: string;
  dish_type: "restaurant" | "home_cook";
  createdAt: string;
  editInstruction?: string;
}

export interface LibraryItem {
  id: string;
  created_at: string;
  filename: string;
  image_url: string;
  item_name: string;
  category: string;
  dish_type: "restaurant" | "home_cook";
  assignment_type: "library" | "food_hack" | "recipe";
  assigned_title: string;
  notes: string;
  white_edge_verified: boolean;
  prompt_compiled: string;
}

export interface UsdaFoodItem {
  fdcId?: number;
  name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface CardIngredient {
  id: string;
  name: string;
  grams: number;
  unit_label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  base_per_100g?: UsdaFoodItem;
  source: "usda" | "manual";
}

export interface FastHackOrder {
  order_name: string;
  additions: string[];
  removals: string[];
  order_tip: string;
  comparison?: {
    name: string;
    calories: number;
    protein_g: number;
  };
}

export interface ConsumerCard {
  id: string;
  card_type: "food_hack" | "recipe";
  title: string;
  subtitle: string;
  chain_or_prep: string;
  image_url: string;
  dietary_tags: string[];
  ingredients: CardIngredient[];
  steps: string[];
  fast_hack_order?: FastHackOrder | null;
  why_it_works?: string[];
  goal_benefits?: string[];
  totals: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  };
  updated_at?: string;
}

export interface StudioQuickPreset {
  id: string;
  label: string;
  dish_type: "restaurant" | "home_cook";
  category: string;
  camera_angle: "eye_level_0deg" | "overhead_90deg";
  item_name: string;
  visual_description: string;
  exclusions: string;
}

export const QUICK_PRESETS: StudioQuickPreset[] = [
  {
    id: "chipotle_bowl",
    label: "Chipotle Carnitas Bowl",
    dish_type: "restaurant",
    category: "chipotle",
    camera_angle: "overhead_90deg",
    item_name: "High-Protein Double Carnitas Burrito Bowl",
    visual_description:
      "Base of cilantro-lime white rice, black beans, double braised pork carnitas, roasted chili-corn salsa, fresh diced tomato salsa, shredded Monterey Jack cheese, and rough-mashed guacamole on top",
    exclusions: "no logos, no text, no branding, no plastic forks",
  },
  {
    id: "chickfila_deluxe",
    label: "Chick-fil-A Deluxe",
    dish_type: "restaurant",
    category: "chickfila",
    camera_angle: "eye_level_0deg",
    item_name: "Crispy Chicken Deluxe Sandwich",
    visual_description:
      "Golden pressure-cooked whole chicken breast cutlet on a toasted buttered brioche bun with melted Colby-Jack cheese, two dill pickle slices, green leaf lettuce, and vine-ripened tomato",
    exclusions: "no logos, no CFA script, no text, no branded sauce tubs",
  },
  {
    id: "home_salmon",
    label: "Lemon-Herb Salmon Plate",
    dish_type: "home_cook",
    category: "ceramic_plate",
    camera_angle: "overhead_90deg",
    item_name: "Pan-Seared Lemon-Herb Salmon & Quinoa",
    visual_description:
      "Crispy-skin wild salmon fillet topped with fresh dill and lemon zest, served alongside tri-color quinoa, blistered cherry tomatoes, and charred asparagus spears",
    exclusions: "no commercial packaging, no logos, no text, no watermarks",
  },
];

export const INGREDIENT_CHIPS = [
  "rough-mashed guacamole",
  "shredded Monterey Jack",
  "cilantro-lime rice",
  "crispy dill pickles",
  "charred asparagus",
  "fresh chopped cilantro",
];

export const INITIAL_QSR_RECORDS: QsrRecord[] = [
  {
    id: 1,
    chain_name: "McDonald's",
    category: 'mcdonalds',
    cuisine_type: 'Burgers',
    item_name: 'Triple-Decker Sesame Cheeseburger (Big Mac Style)',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Open unbranded rigid plain kraft cardboard burger clamshell container on a pure #FFFFFF white background',
    packaging_material: 'Rigid unbleached kraft cardstock',
    packaging_color: 'Natural warm kraft brown',
    visual_description: 'Triple-decker sesame seed bun with two seared beef patties, melted American cheese slices, shredded iceberg lettuce, dill pickles, and creamy special sauce inside an open unbranded kraft clamshell on a pure #FFFFFF white studio background',
    style_instructions: 'Individual sesame seed clarity, clean melted cheese corners, crisp lettuce lift, soft grounded #FFFFFF studio shadow',
    negative_prompt: "McDonald's arches, logos, printed trademarks, text, stickers, branded wrappers",
    asset_filename: '01_mcdonalds_big_mac.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/mcdonalds.png`,
  },
  {
    id: 2,
    chain_name: "McDonald's",
    category: 'mcdonalds',
    cuisine_type: 'Burgers',
    item_name: 'Double Quarter Pounder with Cheese',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Open unbranded matte white & kraft paperboard burger clamshell box on a pure #FFFFFF white background',
    packaging_material: 'Unbleached kraft paperboard clamshell',
    packaging_color: 'Natural kraft brown',
    visual_description: 'Two thick quarter-pound seared beef patties with two slices of melted cheddar cheese, slivered white onions, crinkle-cut dill pickles, and ketchup-mustard on a toasted sesame seed bun inside an open plain kraft clamshell on a pure #FFFFFF white background',
    style_instructions: 'Juicy seared beef edges, glossy melted cheddar, crisp onion slivers, pure #FFFFFF backdrop',
    negative_prompt: "McDonald's arches, logos, printed trademarks, text, branded wrappers",
    asset_filename: '02_mcdonalds_double_quarter.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/mcdonalds.png`,
  },
  {
    id: 3,
    chain_name: "McDonald's",
    category: 'mcdonalds',
    cuisine_type: 'Chicken',
    item_name: '10-Piece Crispy Chicken McNuggets Box',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Open unbranded plain kraft cardboard nugget carton with side dipping cup on a pure #FFFFFF white background',
    packaging_material: 'Rigid plain kraft paperboard',
    packaging_color: 'Warm kraft tan',
    visual_description: 'Ten golden tempura-battered chicken nuggets arranged neatly inside an open unbranded kraft cardboard box alongside a plain unbranded white dipping sauce tub on a pure #FFFFFF white studio background',
    style_instructions: 'Crisp golden tempura batter texture, zero grease sheen, clean paperboard edges against #FFFFFF',
    negative_prompt: "McDonald's arches, logos, printed sauce lids, text, branded boxes",
    asset_filename: '03_mcdonalds_nuggets.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/mcdonalds.png`,
  },
  {
    id: 4,
    chain_name: 'Chipotle',
    category: 'chipotle',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Double Carnitas Burrito Bowl',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded raw pressed aluminum foil burrito bowl with rolled rim edge and unbleached brown compostable paper lid nearby on a pure #FFFFFF white background',
    packaging_material: 'Molded unbleached fiber & pressed aluminum rim',
    packaging_color: 'Natural tan fiber & silver foil',
    visual_description: 'Cilantro-lime white rice base, black beans, double braised pork carnitas, roasted chili-corn salsa, fresh tomato salsa, shredded Monterey Jack cheese, and rough-mashed guacamole in an unbranded foil-rimmed bowl on a pure #FFFFFF white background',
    style_instructions: 'Signature rough-mashed guacamole textures, visible cilantro flecks, roasted corn salsa bits, pure #FFFFFF edges',
    negative_prompt: 'logos, Chipotle branding, printed trademarks, text, stickers, branded bags',
    asset_filename: '04_chipotle_carnitas_bowl.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chipotle.png`,
  },
  {
    id: 5,
    chain_name: 'Chipotle',
    category: 'chipotle',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Flame-Grilled Adobo Chicken Burrito Bowl',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded molded brown fiber burrito bowl with crimped silver foil lid edge on a pure #FFFFFF white background',
    packaging_material: 'Compostable molded fiber & aluminum lid',
    packaging_color: 'Tan fiber & brushed silver',
    visual_description: 'Brown cilantro-lime rice, pinto beans, charred diced adobo chicken breast, fajita bell peppers and onions, tomatillo green-chili salsa, and crisp shredded romaine in an unbranded molded fiber bowl on a pure #FFFFFF white background',
    style_instructions: 'Charred chicken grill marks, distinct fajita pepper strips, crisp romaine shreds, #FFFFFF studio canvas',
    negative_prompt: 'logos, Chipotle branding, printed foil text, stickers',
    asset_filename: '05_chipotle_chicken_bowl.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chipotle.png`,
  },
  {
    id: 6,
    chain_name: 'Chipotle',
    category: 'chipotle',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Barbacoa Soft Tacos (3-Pack)',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded pressed aluminum foil platter tray lined with plain brown deli paper on a pure #FFFFFF white background',
    packaging_material: 'Pressed aluminum foil & unbleached deli paper',
    packaging_color: 'Silver foil & kraft brown',
    visual_description: 'Three soft flour tortillas filled with shredded braised beef barbacoa, diced white onion, fresh cilantro, queso fresco crumble, and tomatillo red-chili salsa resting in an unbranded foil tray on a pure #FFFFFF white background',
    style_instructions: 'Tender shredded beef strands, crisp diced onion geometry, zero shadow bleed onto #FFFFFF perimeter',
    negative_prompt: 'logos, Chipotle branding, printed wrappers, text',
    asset_filename: '06_chipotle_barbacoa_tacos.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chipotle.png`,
  },
  {
    id: 7,
    chain_name: 'Chick-fil-A',
    category: 'chickfila',
    cuisine_type: 'Chicken',
    item_name: 'Crispy Chicken Deluxe Sandwich',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Generic white unprinted wax-lined paper sandwich pouch bag with unbranded red-and-white checkered greaseproof liner on a pure #FFFFFF white background',
    packaging_material: 'Foil-insulated unprinted paper pouch',
    packaging_color: 'Crisp white & subtle red-white check',
    visual_description: 'Crispy pressure-cooked whole chicken breast cutlet on a toasted buttered brioche bun with melted Colby-Jack cheese, two dill pickle slices, green leaf lettuce, and vine-ripened tomato peeking from a plain white foil-lined pouch on a pure #FFFFFF white background',
    style_instructions: 'Golden peanut oil crisping, fine breading crumbles, buttery toasted brioche bun sheen',
    negative_prompt: 'Chick-fil-A logo, CFA script, trademarks, cow mascots, branded sauce tubs',
    asset_filename: '07_chickfila_deluxe.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chickfila.png`,
  },
  {
    id: 8,
    chain_name: 'Chick-fil-A',
    category: 'chickfila',
    cuisine_type: 'Chicken',
    item_name: 'Grilled Chicken Nuggets & Kale Crunch Bowl',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded clear-rimmed white paperboard macro bowl with plain white deli liner on a pure #FFFFFF white background',
    packaging_material: 'Plain white food-grade paperboard tub',
    packaging_color: 'Clean matte white',
    visual_description: 'Bite-sized charred grilled chicken breast nuggets paired with massaged curly kale, shredded green cabbage, roasted almonds, and apple cider vinaigrette in a plain white paperboard bowl on a pure #FFFFFF white background',
    style_instructions: 'Distinct grill sear marks on chicken bites, crisp kale texture, clean white tub rim against #FFFFFF',
    negative_prompt: 'Chick-fil-A logo, CFA script, branded dressing packets, text',
    asset_filename: '08_chickfila_grilled_nuggets.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chickfila.png`,
  },
  {
    id: 9,
    chain_name: 'Chick-fil-A',
    category: 'chickfila',
    cuisine_type: 'Chicken',
    item_name: 'Spicy Chicken Biscuit & Hash Brown Box',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white paperboard breakfast clamshell lined with greaseproof paper on a pure #FFFFFF white background',
    packaging_material: 'Plain white paperboard box',
    packaging_color: 'Clean matte white',
    visual_description: 'Flaky golden buttermilk biscuit split around a crispy cayenne-seasoned fried chicken breast fillet inside an open unbranded white paperboard clamshell on a pure #FFFFFF white studio background',
    style_instructions: 'Layered flaky biscuit crumb, spicy golden-red breading crust, soft studio contact shadow on #FFFFFF',
    negative_prompt: 'Chick-fil-A logo, CFA script, branded wrappers, text',
    asset_filename: '09_chickfila_spicy_biscuit.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/chickfila.png`,
  },
  {
    id: 10,
    chain_name: 'In-N-Out Burger',
    category: 'innout',
    cuisine_type: 'Burgers',
    item_name: 'Double-Double Cheeseburger',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Classic unbranded open-face white wax paper fold sleeve resting inside a plain white cardboard boat on a pure #FFFFFF white background',
    packaging_material: 'Greaseproof white wax paper & plain cardstock boat',
    packaging_color: 'Crisp white',
    visual_description: 'Two seared beef patties with melted American cheese, crisp hand-leafed iceberg lettuce, thick tomato slice, and burger spread on a toasted sponge-dough bun nestled in a plain white wax sleeve and cardboard boat on a pure #FFFFFF white background',
    style_instructions: 'Toasted bun cross-section visible, crisp lettuce layers without grease artifacts, clean wax paper fold',
    negative_prompt: 'In-N-Out palm trees, crossed palm logo, red text, branded paper',
    asset_filename: '10_innout_double_double.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/innout.png`,
  },
  {
    id: 11,
    chain_name: 'In-N-Out Burger',
    category: 'innout',
    cuisine_type: 'Burgers',
    item_name: 'Protein-Style Lettuce-Wrapped Double',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded white wax paper half-wrap sleeve inside a plain white paperboard boat on a pure #FFFFFF white background',
    packaging_material: 'White wax paper & plain white cardstock boat',
    packaging_color: 'Crisp white',
    visual_description: 'Bunless double cheeseburger wrapped tightly in crisp whole-leaf iceberg lettuce holding two seared beef patties, melted American cheese, grilled onions, and ripe tomato inside a plain white wax wrap on a pure #FFFFFF white background',
    style_instructions: 'Fresh crisp iceberg leaf veins, melted cheese fold, clean unprinted white sleeve on #FFFFFF',
    negative_prompt: 'In-N-Out palm trees, crossed palm logo, red text, branded paper',
    asset_filename: '11_innout_protein_style.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/innout.png`,
  },
  {
    id: 12,
    chain_name: 'In-N-Out Burger',
    category: 'innout',
    cuisine_type: 'Burgers',
    item_name: 'Animal-Style Loaded Hand-Cut Fries',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded plain white rectangular cardboard fry boat on a pure #FFFFFF white background',
    packaging_material: 'Plain white cardstock fry boat',
    packaging_color: 'Crisp matte white',
    visual_description: 'Freshly cut skin-on golden french fries topped with a slice of melted American cheese, caramelized chopped grilled onions, and tangy spread inside an unbranded white cardboard boat on a pure #FFFFFF white studio background',
    style_instructions: 'Crisp fry edges, visible potato skin flecks, smooth melted cheese blanket, pure #FFFFFF edges',
    negative_prompt: 'In-N-Out palm trees, crossed palm logo, red text, branded boat',
    asset_filename: '12_innout_animal_fries.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/innout.png`,
  },
  {
    id: 13,
    chain_name: 'Popeyes',
    category: 'popeyes',
    cuisine_type: 'Chicken',
    item_name: 'Spicy Crispy Chicken Sandwich',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unprinted plain bright orange wax paper wrap and generic kraft cardboard rectangular boat on a pure #FFFFFF white background',
    packaging_material: 'Textured kraft cardstock & plain orange wax wrap',
    packaging_color: 'Warm kraft brown & unprinted orange wax',
    visual_description: 'Extremely crispy spicy fried chicken breast fillet on a toasted brioche bun with thick spicy orange-hued mayo drizzle and thick-cut dill pickles resting on plain orange wax paper in a kraft boat on a pure #FFFFFF white background',
    style_instructions: 'Jagged flaky buttermilk batter crust, deep golden-brown fry color, crisp brioche bun glaze',
    negative_prompt: 'Popeyes Louisiana Kitchen logo, branded signatures, printed packaging texts',
    asset_filename: '13_popeyes_spicy_chicken.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/popeyes.png`,
  },
  {
    id: 14,
    chain_name: 'Popeyes',
    category: 'popeyes',
    cuisine_type: 'Chicken',
    item_name: '3-Piece Spicy Fried Chicken & Biscuit Box',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Open unbranded kraft cardboard combo box lined with plain orange wax paper on a pure #FFFFFF white background',
    packaging_material: 'Corrugated kraft box & plain orange wax liner',
    packaging_color: 'Kraft brown & plain orange',
    visual_description: 'Crispy spicy fried chicken drumstick, thigh, and wing alongside a golden flaky buttermilk biscuit inside an open unbranded kraft cardboard box lined with plain orange wax paper on a pure #FFFFFF white background',
    style_instructions: 'High-shattering flaky batter ridges, flaky biscuit layers, clean box edges on #FFFFFF',
    negative_prompt: 'Popeyes logo, printed box graphics, text, branded bags',
    asset_filename: '14_popeyes_combo_box.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/popeyes.png`,
  },
  {
    id: 15,
    chain_name: 'Popeyes',
    category: 'popeyes',
    cuisine_type: 'Chicken',
    item_name: 'Blackened Chicken Tenders (5-Piece)',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded kraft cardboard rectangular boat with plain white dipping cup on a pure #FFFFFF white background',
    packaging_material: 'Unbleached kraft cardstock boat',
    packaging_color: 'Warm kraft brown',
    visual_description: 'Five seared blackened seasoned chicken breast tenders (unbreaded) with visible herb crust resting in an unbranded kraft boat beside a plain dipping sauce cup on a pure #FFFFFF white studio background',
    style_instructions: 'Rich Cajun blackened spice crust, juicy tender meat grain, clean #FFFFFF border',
    negative_prompt: 'Popeyes logo, printed trademarks, text, branded sauce lids',
    asset_filename: '15_popeyes_blackened_tenders.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/popeyes.png`,
  },
  {
    id: 16,
    chain_name: "Jersey Mike's",
    category: 'jerseymikes',
    cuisine_type: 'Subs & Sandwiches',
    item_name: "Original Italian Sub (Mike's Way)",
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white butcher paper wrapping sheet partially unrolled and held with generic tape on a pure #FFFFFF white background',
    packaging_material: 'Unbranded matte white butcher paper',
    packaging_color: 'Clean matte white',
    visual_description: 'Thinly sliced prosciuttini, cappacuolo, salami, pepperoni, and provolone topped with shredded iceberg lettuce, tomato, red wine vinegar, olive oil, and oregano on a sub roll wrapped in plain white butcher paper on a pure #FFFFFF white background',
    style_instructions: 'Micro-thin ribbon sliced cold cuts stacked high, shredded lettuce with vinegar sheen, visible dried oregano dust',
    negative_prompt: "Jersey Mike's lettering, JM logo, sub numbering stamps, branding",
    asset_filename: '16_jerseymikes_italian.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jerseymikes.png`,
  },
  {
    id: 17,
    chain_name: "Jersey Mike's",
    category: 'jerseymikes',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Grilled Philly Cheesesteak Sub',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded white foil-lined deli wrap partially peeled back on a pure #FFFFFF white background',
    packaging_material: 'Foil-lined plain white deli paper',
    packaging_color: 'Matte white & silver foil',
    visual_description: 'Chopped grilled ribeye steak with melted white American cheese, sautéed onions, and sweet green bell peppers stuffed into a soft sub roll inside an unbranded white foil-lined wrap on a pure #FFFFFF white background',
    style_instructions: 'Seared steak bits, creamy melted white cheese ribbons, crisp pepper edges against #FFFFFF',
    negative_prompt: "Jersey Mike's lettering, JM logo, branded paper, text",
    asset_filename: '17_jerseymikes_cheesesteak.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jerseymikes.png`,
  },
  {
    id: 18,
    chain_name: "Jersey Mike's",
    category: 'jerseymikes',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Turkey & Provolone Sub in a Tub',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded clear-sided white paperboard salad tub with plain lid nearby on a pure #FFFFFF white background',
    packaging_material: 'Plain white food-grade salad tub',
    packaging_color: 'Crisp matte white',
    visual_description: 'Chopped oven-roasted turkey breast and provolone cheese ribbons over a bed of shredded iceberg lettuce, diced tomatoes, red onions, and oregano vinaigrette in an unbranded salad tub on a pure #FFFFFF white background',
    style_instructions: 'Fresh shredded lettuce crispness, layered turkey ribbons, clean tub rim on #FFFFFF',
    negative_prompt: "Jersey Mike's lettering, JM logo, branded tub print, text",
    asset_filename: '18_jerseymikes_sub_tub.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jerseymikes.png`,
  },
  {
    id: 19,
    chain_name: 'Taco Bell',
    category: 'tacobell',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Loaded Crunchwrap Supreme',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Generic plain white wax paper fold wrap and neutral unprinted cardboard taco cradle on a pure #FFFFFF white background',
    packaging_material: 'Plain wax paper & unbleached cardboard cradle',
    packaging_color: 'White wax & natural kraft',
    visual_description: 'Seared hexagonal toasted flour tortilla halved to expose seasoned beef, warm nacho cheese sauce, crisp tostada shell, sour cream, lettuce, and diced tomatoes resting on plain white wax paper on a pure #FFFFFF white background',
    style_instructions: 'Precise grilled tortilla fold lines, seasoned beef texture, fine cheddar shreds, cool diced tomatoes',
    negative_prompt: 'Taco Bell bell logo, purple patterns, printed wrappers, branded packets',
    asset_filename: '19_tacobell_crunchwrap.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/tacobell.png`,
  },
  {
    id: 20,
    chain_name: 'Taco Bell',
    category: 'tacobell',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Cantina Chicken Crispy Tacos (2-Pack)',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded natural kraft cardboard 2-slot taco holder on a pure #FFFFFF white background',
    packaging_material: 'Unbleached kraft cardboard cradle',
    packaging_color: 'Natural kraft tan',
    visual_description: 'Two golden toasted corn taco shells grilled with a crispy cheddar exterior, filled with slow-roasted shredded chicken, shredded purple cabbage, pico de gallo, and avocado ranch in a plain kraft taco cradle on a pure #FFFFFF white background',
    style_instructions: 'Crisp toasted cheese shell crust, vibrant purple cabbage shreds, clean #FFFFFF studio backdrop',
    negative_prompt: 'Taco Bell bell logo, purple patterns, printed wrappers, text',
    asset_filename: '20_tacobell_cantina_tacos.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/tacobell.png`,
  },
  {
    id: 21,
    chain_name: 'Taco Bell',
    category: 'tacobell',
    cuisine_type: 'Mexican & Bowls',
    item_name: 'Steak Power Protein Bowl',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded matte black-and-kraft compostable oval bowl on a pure #FFFFFF white background',
    packaging_material: 'Unprinted molded fiber oval bowl',
    packaging_color: 'Matte charcoal & kraft',
    visual_description: 'Marinated grilled steak strips over seasoned rice, black beans, shredded romaine lettuce, cheddar cheese, guacamole, reduced-fat sour cream, and diced tomatoes in a plain oval bowl on a pure #FFFFFF white background',
    style_instructions: 'Defined ingredient quadrants, charred steak cubes, fresh guacamole dollop, pure #FFFFFF edges',
    negative_prompt: 'Taco Bell bell logo, purple patterns, branded bowls, text',
    asset_filename: '21_tacobell_power_bowl.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/tacobell.png`,
  },
  {
    id: 22,
    chain_name: 'Panda Express',
    category: 'pandaexpress',
    cuisine_type: 'Asian',
    item_name: 'Orange Chicken & Chow Mein Box',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Plain white unprinted wire-handled paper takeout folding pail (Chinese takeout box) on a pure #FFFFFF white background',
    packaging_material: 'Folded white paperboard takeout pail',
    packaging_color: 'Pure white paperboard',
    visual_description: 'Crisp battered wok-tossed orange chicken glazed in sweet and spicy citrus sauce with dried chili flakes and green onions inside an open unprinted white takeout pail on a pure #FFFFFF white background',
    style_instructions: 'High-gloss wok glaze, deep caramelized citrus sauce highlights, crisp paperboard edges against #FFFFFF',
    negative_prompt: 'Panda logo, Panda Express branding, panda bear silhouettes, red print',
    asset_filename: '22_panda_orange_chicken.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/pandaexpress.png`,
  },
  {
    id: 23,
    chain_name: 'Panda Express',
    category: 'pandaexpress',
    cuisine_type: 'Asian',
    item_name: 'Beijing Beef & Steamed Super Greens',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded plain white 2-compartment paperboard takeout tray on a pure #FFFFFF white background',
    packaging_material: 'Plain white molded paperboard bento tray',
    packaging_color: 'Crisp matte white',
    visual_description: 'Crispy sliced beef strips tossed in sweet-tangy wok glaze with red bell peppers and onions alongside steamed broccoli, kale, and cabbage in a plain white 2-compartment tray on a pure #FFFFFF white background',
    style_instructions: 'Glossy caramelized beef glaze, vibrant green broccoli florets, clean tray rim on #FFFFFF',
    negative_prompt: 'Panda logo, Panda Express branding, red print, text',
    asset_filename: '23_panda_beijing_beef.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/pandaexpress.png`,
  },
  {
    id: 24,
    chain_name: 'Panda Express',
    category: 'pandaexpress',
    cuisine_type: 'Asian',
    item_name: 'Grilled Teriyaki Chicken & Fried Rice',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Plain white unprinted takeout carton with wooden chopsticks resting beside on a pure #FFFFFF white background',
    packaging_material: 'Plain white folded paperboard carton',
    packaging_color: 'Crisp matte white',
    visual_description: 'Char-grilled boneless chicken thigh slices glazed in glossy soy-ginger teriyaki sauce over wok-fried egg rice with peas and carrots inside a plain white takeout carton on a pure #FFFFFF white background',
    style_instructions: 'Flame-grilled chicken char lines, glistening teriyaki glaze, fluffy separated rice grains',
    negative_prompt: 'Panda logo, Panda Express branding, branded chopstick sleeves, text',
    asset_filename: '24_panda_teriyaki.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/pandaexpress.png`,
  },
  {
    id: 25,
    chain_name: "Jimmy John's",
    category: 'jimmyjohns',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Gourmet Turkey Club Sub',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded matte white butcher paper wrapping cylinder sliced squarely in half on a pure #FFFFFF white background',
    packaging_material: 'Matte white butcher wrap paper',
    packaging_color: 'Neutral white',
    visual_description: 'Paper-wrapped sliced turkey breast sub sandwich on crisp French baguette with avocado spread, crisp bacon, provolone, cucumber slices, and shredded lettuce sliced cleanly in half on a pure #FFFFFF white background',
    style_instructions: 'Crisp white baguette crust blister crackle, dense tight cross-section, abundant thin cucumber slices',
    negative_prompt: "Jimmy John's typography, JJ logo, black-and-white trademark graphics",
    asset_filename: '25_jimmyjohns_turkey_club.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jimmyjohns.png`,
  },
  {
    id: 26,
    chain_name: "Jimmy John's",
    category: 'jimmyjohns',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Spicy East Coast Italian Unwich (Lettuce Wrap)',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white butcher paper wrap folded tightly around a crisp iceberg lettuce cylinder on a pure #FFFFFF white background',
    packaging_material: 'Matte white deli butcher paper',
    packaging_color: 'Clean matte white',
    visual_description: 'Bunless lettuce-wrapped Italian sub rolled in crisp whole iceberg lettuce leaves stuffed with salami, capocollo, provolone, hot cherry peppers, tomatoes, and oil-vinegar inside plain white butcher paper on a pure #FFFFFF white background',
    style_instructions: 'Tightly rolled fresh green lettuce cross-section, distinct deli meat layers, pure #FFFFFF backdrop',
    negative_prompt: "Jimmy John's typography, JJ logo, branded stickers, text",
    asset_filename: '26_jimmyjohns_unwich.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jimmyjohns.png`,
  },
  {
    id: 27,
    chain_name: "Jimmy John's",
    category: 'jimmyjohns',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Roast Beef & Cheddar French Sub',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded matte white deli paper half-wrap on a pure #FFFFFF white background',
    packaging_material: 'Matte white butcher wrap paper',
    packaging_color: 'Neutral white',
    visual_description: 'Medium-rare sliced roast beef piled inside crusty French bread with sharp cheddar cheese, crisp lettuce, ripe tomato, and Dijon mayo wrapped in plain white butcher paper on a pure #FFFFFF white background',
    style_instructions: 'Pink-centered roast beef folds, golden baguette crust crackle, clean #FFFFFF edges',
    negative_prompt: "Jimmy John's typography, JJ logo, black-and-white graphics, text",
    asset_filename: '27_jimmyjohns_roast_beef.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/jimmyjohns.png`,
  },
  {
    id: 28,
    chain_name: "Arby's",
    category: 'arbys',
    cuisine_type: 'Burgers',
    item_name: 'Classic Roast Beef & Cheddar Stack',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded metallic silver foil pouch wrap with unprinted matte white cardboard serving collar on a pure #FFFFFF white background',
    packaging_material: 'Metallic silver foil wrap & white cardstock collar',
    packaging_color: 'Silver foil & matte white',
    visual_description: 'Ultra-thin shaved warm roast beef ribbons piled high on a toasted onion roll with glistening warm cheddar cheese sauce cascading downward inside a plain silver foil wrap on a pure #FFFFFF white background',
    style_instructions: 'Thin shaved roast beef ribbon layers, smooth cheddar sauce viscosity, toasted onion bun',
    negative_prompt: "Arby's hat logo, Arby's branding, red text graphics, branded wrappers",
    asset_filename: '28_arbys_beef_cheddar.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/arbys.png`,
  },
  {
    id: 29,
    chain_name: "Arby's",
    category: 'arbys',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Smokehouse Brisket & Gouda Sandwich',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain kraft & silver foil-lined deli wrap peeled open on a pure #FFFFFF white background',
    packaging_material: 'Foil-lined plain kraft deli paper',
    packaging_color: 'Kraft brown & silver',
    visual_description: 'Slow-smoked sliced beef brisket with melted smoked Gouda cheese, crispy onion strings, smoky BBQ sauce, and mayo on a toasted star-top brioche bun in a plain foil-lined wrap on a pure #FFFFFF white background',
    style_instructions: 'Visible brisket smoke ring, crispy golden onion tanglers, rich BBQ glaze, pure #FFFFFF backdrop',
    negative_prompt: "Arby's hat logo, Arby's branding, red text, branded wrappers",
    asset_filename: '29_arbys_brisket.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/arbys.png`,
  },
  {
    id: 30,
    chain_name: "Arby's",
    category: 'arbys',
    cuisine_type: 'Burgers',
    item_name: 'Seasoned Curly Fries in Cardboard Boat',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded plain white & kraft ventilated cardboard fry cup on a pure #FFFFFF white background',
    packaging_material: 'Plain white cardstock fry sleeve',
    packaging_color: 'Clean matte white',
    visual_description: 'Golden spiral-cut seasoned curly fries with crisp spice coating served inside an unbranded white cardboard fry sleeve on a pure #FFFFFF white studio background',
    style_instructions: 'Precise spiral curvature definition, visible peppercorn & paprika seasoning flecks, #FFFFFF edges',
    negative_prompt: "Arby's hat logo, Arby's branding, red text, branded sleeves",
    asset_filename: '30_arbys_curly_fries.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/arbys.png`,
  },
  {
    id: 31,
    chain_name: 'Subway',
    category: 'subway',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Toasted Rotisserie Chicken Sub',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded white deli-paper wrap bed on a neutral unprinted tray on a pure #FFFFFF white background',
    packaging_material: 'Unprinted white deli butcher paper',
    packaging_color: 'Clean white',
    visual_description: 'Toasted Italian herbs and cheese sub bread filled with seasoned rotisserie chicken strips, provolone, spinach leaves, red onion rings, and bell peppers resting on plain white deli paper on a pure #FFFFFF white background',
    style_instructions: 'Bread score marks crisp, individual vegetable folds distinct without blur, clean white paper bed',
    negative_prompt: 'Subway logo, yellow-green stripes, S-arrow emblems, text',
    asset_filename: '31_subway_rotisserie.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/subway.png`,
  },
  {
    id: 32,
    chain_name: 'Subway',
    category: 'subway',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Spicy Italian Pepperoni & Salami Sub',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white butcher paper sub sleeve partially unrolled on a pure #FFFFFF white background',
    packaging_material: 'Unprinted white deli paper',
    packaging_color: 'Crisp matte white',
    visual_description: 'Toasted artisan Italian bread layered with overlapping pepperoni and Genoa salami slices, provolone cheese, shredded lettuce, tomatoes, black olives, and banana peppers on plain white paper on a pure #FFFFFF white background',
    style_instructions: 'Crisp salami & pepperoni marbling, vibrant banana pepper rings, pure #FFFFFF edges',
    negative_prompt: 'Subway logo, yellow-green stripes, S-arrow emblems, text',
    asset_filename: '32_subway_spicy_italian.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/subway.png`,
  },
  {
    id: 33,
    chain_name: 'Subway',
    category: 'subway',
    cuisine_type: 'Subs & Sandwiches',
    item_name: 'Steak & Cheese Protein Bowl (No Breader)',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded matte black-and-white paperboard salad bowl on a pure #FFFFFF white background',
    packaging_material: 'Unprinted food-grade paperboard bowl',
    packaging_color: 'Matte white interior',
    visual_description: 'Seared sliced steak strips with melted shredded Monterey cheddar over crisp baby spinach, sliced cucumbers, green bell peppers, and red onions in a plain paperboard bowl on a pure #FFFFFF white background',
    style_instructions: 'Crisp vegetable geometry, juicy steak strips, clean bowl rim against #FFFFFF',
    negative_prompt: 'Subway logo, yellow-green stripes, branded bowls, text',
    asset_filename: '33_subway_steak_bowl.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/subway.png`,
  },
  {
    id: 34,
    chain_name: "Wendy's",
    category: 'wendys',
    cuisine_type: 'Burgers',
    item_name: "Dave's Double Square Cheeseburger",
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white foil-lined square burger wrap peeled open on a pure #FFFFFF white background',
    packaging_material: 'Unprinted foil-laminated white paper wrap',
    packaging_color: 'Crisp white & silver foil interior',
    visual_description: 'Two fresh square seared beef patties with melted American cheese, crisp leaf lettuce, thick ripe tomato slice, crinkle-cut pickles, red onion rings, and ketchup-mayo on a toasted bun in a plain white foil-lined wrap on a pure #FFFFFF white background',
    style_instructions: 'Signature square patty corners, glossy melted cheddar, crisp lettuce lift, pure #FFFFFF backdrop',
    negative_prompt: "Wendy's logo, red-and-white stripes, cameo emblem, text, branded wrappers",
    asset_filename: '34_wendys_daves_double.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/wendys.png`,
  },
  {
    id: 35,
    chain_name: "Wendy's",
    category: 'wendys',
    cuisine_type: 'Chicken',
    item_name: 'Spicy Asiago Ranch Chicken Club',
    dish_type: "restaurant",
    camera_angle: 'eye_level_0deg',
    angle_label: 'Eye-Level Side View (0°)',
    packaging_type: 'Unbranded plain white foil-lined sandwich pouch partially opened on a pure #FFFFFF white background',
    packaging_material: 'Unprinted foil-laminated white paper pouch',
    packaging_color: 'Crisp white & silver foil',
    visual_description: 'Crispy spicy breaded chicken breast fillet topped with aged Asiago cheese slice, thick-cut applewood smoked bacon, green leaf lettuce, tomato, and creamy ranch on a toasted bun in a plain white foil wrap on a pure #FFFFFF white background',
    style_instructions: 'Crispy spicy breading texture, smoky bacon strips, clean white foil wrap on #FFFFFF',
    negative_prompt: "Wendy's logo, red-and-white stripes, cameo emblem, text",
    asset_filename: '35_wendys_asiago_club.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/wendys.png`,
  },
  {
    id: 36,
    chain_name: "Wendy's",
    category: 'wendys',
    cuisine_type: 'Burgers',
    item_name: 'Parmesan Caesar Chicken Salad Bowl',
    dish_type: "restaurant",
    camera_angle: 'overhead_90deg',
    angle_label: "Overhead Bird's-Eye (90°)",
    packaging_type: 'Unbranded clear-rimmed plain white salad bowl on a pure #FFFFFF white background',
    packaging_material: 'Plain white food-grade salad bowl',
    packaging_color: 'Crisp matte white',
    visual_description: 'Chopped romaine lettuce topped with warm grilled chicken breast strips, shaved Parmesan cheese, crisp garlic croutons, and creamy Caesar dressing in a plain white bowl on a pure #FFFFFF white background',
    style_instructions: 'Crisp romaine ribs, shaved Parmesan curls, char-grilled chicken slices, pure #FFFFFF edges',
    negative_prompt: "Wendy's logo, branded salad lids, text, stickers",
    asset_filename: '36_wendys_caesar_salad.png',
    white_edge_verified: true,
    image_src: `${API_BASE}/mockups/wendys.png`,
  },
];
