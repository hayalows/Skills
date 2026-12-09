// Creative genome data for the Divergence Engine.
// Every option is a design provocation, not a style. The designer must tie each
// chosen option to a real fact of the brief or reroll it.

// lens: observational | analogical | typographic | material (from the Design DNA Lab's three thesis lenses, plus material)
export const AXES = {
  idea_source: [
    { id: "place", lens: "observational", label: "The place", ask: "Which street, building, landscape, map or view belongs only to this business?" },
    { id: "process", lens: "observational", label: "The process", ask: "What happens, step by step, when the thing is made or served? Which step is unusual?" },
    { id: "people", lens: "observational", label: "The people", ask: "What does the founder, staff or customer do or say that nobody else does?" },
    { id: "product", lens: "observational", label: "The product itself", ask: "What does the product look like cut open, close up, mid-use? Which physical property is ownable?" },
    { id: "time", lens: "observational", label: "Time and ritual", ask: "When does this business happen? Which hour, season or ritual defines it?" },
    { id: "tool", lens: "analogical", label: "A tool of the trade", ask: "Which everyday object of this trade can be seen as a form, not an illustration?" },
    { id: "contradiction", lens: "analogical", label: "The contradiction", ask: "Which two qualities does the brand hold at once? Make the tension visible." },
    { id: "borrowed-system", lens: "analogical", label: "A system from another field", ask: "Which system from another field (see analogy field) explains this business better than its own category does?" },
    { id: "language", lens: "typographic", label: "Language and idiom", ask: "Which local phrase, proverb, sign-writing habit or sound belongs here? Check meaning and rights." },
    { id: "name", lens: "typographic", label: "The letters of the name", ask: "What do the actual letters, their rhythm, repeats or sound make possible?" },
    { id: "data", lens: "material", label: "A real quantity", ask: "Which measurable thing (time, temperature, weight, distance, count) can drive form?" },
    { id: "material", lens: "material", label: "The material it lives on", ask: "Which substrate will carry the brand most often, and what does it want to do?" }
  ],
  mark_form: [
    { id: "custom-wordmark", label: "Wordmark with one drawn intervention", ask: "Which single letter change carries the idea without hurting reading?" },
    { id: "lettering", label: "Fully drawn lettering", ask: "What is the lettering's construction logic (tool, stroke, joins, rhythm)?" },
    { id: "ligature-monogram", label: "Letters joined into one form", ask: "Which letters genuinely want to connect? Never a letter in a circle." },
    { id: "object-silhouette", label: "Reduced silhouette of a specific object", ask: "Which object of this exact business, reduced until only its gesture remains?" },
    { id: "abstract-gesture", label: "Abstract form carrying motion or tension", ask: "What movement or tension does the idea have, without depicting anything?" },
    { id: "emblem", label: "Compact emblem with type and image locked", ask: "Where would a stamp or seal be pressed, and why does it need words inside?" },
    { id: "variable-mark", label: "Mark that changes by rule", ask: "What real variable (time, place, product, data) changes it, and what never changes?" },
    { id: "container", label: "A frame that holds content", ask: "What does the frame hold, and why is the holding the idea?" },
    { id: "glyph-family", label: "A family of small symbols", ask: "What set of things does the business name or sort, and which one is the logo?" },
    { id: "no-logo", label: "The system is the logo", ask: "Which colour, type and device together are recognisable with no mark at all?" }
  ],
  type_stance: [
    { id: "crisp-serif", label: "High-contrast serif, sharp and editorial" },
    { id: "soft-serif", label: "Warm, soft or wonky serif with character" },
    { id: "grotesk-extreme", label: "Plain grotesk used at extreme sizes and tight spacing" },
    { id: "condensed-poster", label: "Condensed poster face, stacked and loud" },
    { id: "wide-extended", label: "Wide or extended sans, calm and architectural" },
    { id: "mono-utility", label: "Monospace or utilitarian, the voice of tickets and labels" },
    { id: "slab-vernacular", label: "Slab or vernacular face with sign-painter energy" },
    { id: "hand-drawn", label: "Drawn display lettering with a plain text face" },
    { id: "variable-kinetic", label: "Variable font whose axes carry meaning" },
    { id: "clash-pair", label: "Two deliberately contrasting faces" }
  ],
  colour_logic: [
    { id: "one-owned-colour", label: "One owned colour carries everything; neutrals do the rest" },
    { id: "sampled-material", label: "Palette sampled from the real product, place or material, in its real proportions" },
    { id: "spot-ink", label: "Two or three print inks that overprint into a third" },
    { id: "chroma-clash", label: "Two high-chroma colours that vibrate together" },
    { id: "tonal-mono", label: "One hue in many tones" },
    { id: "day-night", label: "Two palettes for two times or two modes of use" },
    { id: "category-inverted", label: "The opposite of the category's colours, on purpose" },
    { id: "colour-code", label: "Each colour means one thing in the system" }
  ],
  composition: [
    { id: "crop-bleed", label: "Huge forms cropped by the edge" },
    { id: "stack", label: "Vertical stacks of type and image" },
    { id: "grid-break", label: "A strict grid with one deliberate break" },
    { id: "frame-window", label: "Content seen through a frame or aperture" },
    { id: "repeat-rhythm", label: "Repetition and interval as the image" },
    { id: "cut-slice", label: "A line that cuts and shifts the surface" },
    { id: "overprint-layer", label: "Transparent layers that make new shapes" },
    { id: "scale-clash", label: "Very small beside very big" },
    { id: "ledger-table", label: "Receipt, menu or timetable structure as layout" },
    { id: "map-diagram", label: "Layout as a map, plan or diagram" },
    { id: "collage", label: "Cut and assembled matter" }
  ],
  image_mode: [
    { id: "type-only", label: "No pictures; type and colour carry the meaning" },
    { id: "documentary", label: "Unstaged photography with a stated camera behaviour" },
    { id: "still-life", label: "Studio still life with strict light and angle" },
    { id: "line-illustration", label: "Drawn line illustration with one consistent hand" },
    { id: "cut-shape", label: "Flat cut shapes, like paper or block print" },
    { id: "diagram", label: "Plans, cross-sections, measures" },
    { id: "macro-texture", label: "Close-up material and texture" },
    { id: "archival", label: "Archive or found material, with rights" },
    { id: "generative", label: "Pattern made by a rule or by data" }
  ],
  device: [
    { id: "mark-as-frame", label: "The mark's shape frames photos and text" },
    { id: "slice-line", label: "One cutting line that recurs" },
    { id: "stamp", label: "A stamp pressed onto surfaces" },
    { id: "measure-rules", label: "Rules, ticks and measures" },
    { id: "tab-ticket", label: "Tabs, tickets and perforations" },
    { id: "route-line", label: "A route or path that connects things" },
    { id: "index-numbers", label: "Big numbers as an index" },
    { id: "brackets", label: "Brackets that hold words or images" },
    { id: "band", label: "A band or stripe with a meaning" },
    { id: "mark-pattern", label: "The mark repeated into a pattern" },
    { id: "offset", label: "An offset or shadow that shifts" },
    { id: "annotation", label: "Handwritten notes over clean layouts" }
  ],
  motion: [
    { id: "slow-reveal", label: "Slow reveal" }, { id: "stamp-hit", label: "Stamp and hit" },
    { id: "conveyor", label: "Conveyor slide" }, { id: "breathe", label: "Breathe and scale" },
    { id: "turn", label: "Turn and rotate" }, { id: "ticker", label: "Ticker and type-on" },
    { id: "split-flap", label: "Split-flap flip" }, { id: "assemble", label: "Pieces assemble" },
    { id: "pour-fill", label: "Pour and fill" }, { id: "draw-on", label: "Line draws on" }
  ],
  voice: [
    { id: "plain-host", label: "Plain-spoken host" }, { id: "deadpan", label: "Deadpan wit" },
    { id: "sensory", label: "Sensory and exact" }, { id: "instruction", label: "Instruction and recipe" },
    { id: "proverb", label: "Proverb and elder" }, { id: "declarative", label: "Bold declaratives" },
    { id: "local-talk", label: "Local conversational, with care" }, { id: "curator", label: "Curator's notes" }
  ],
  material: [
    { id: "uncoated-spot", label: "Uncoated paper, one spot ink" }, { id: "kraft", label: "Kraft and brown stock" },
    { id: "enamel-sign", label: "Painted or enamel signage" }, { id: "riso", label: "Risograph grain" },
    { id: "emboss", label: "Blind emboss or foil" }, { id: "woven", label: "Woven or printed cloth" },
    { id: "ceramic", label: "Ceramic and tile" }, { id: "light", label: "Light, neon, screen" },
    { id: "wood", label: "Wood, burnt or carved" }, { id: "chalk", label: "Chalk and board" }
  ],
  analogy_field: [
    { id: "transit", label: "Transit and wayfinding" }, { id: "sport", label: "Sport and scoreboards" },
    { id: "lab", label: "Science lab and specimens" }, { id: "music", label: "Music and scores" },
    { id: "cartography", label: "Maps and cartography" }, { id: "theatre", label: "Theatre and programmes" },
    { id: "post", label: "Post office and stamps" }, { id: "library", label: "Library and catalogues" },
    { id: "weather", label: "Weather and almanacs" }, { id: "textile", label: "Textile and pattern books" },
    { id: "print-shop", label: "Print shop and ephemera" }, { id: "market", label: "Market stalls and trade" },
    { id: "radio", label: "Radio and broadcast" }, { id: "botany", label: "Botany and field guides" }
  ]
};

export const AXIS_ORDER = Object.keys(AXES);

// Pairs that fight each other. The engine never deals them together.
export const INCOMPATIBLE = [
  ["image_mode:type-only", "composition:collage"],
  ["mark_form:no-logo", "device:mark-pattern"],
  ["mark_form:no-logo", "device:mark-as-frame"],
  ["image_mode:type-only", "image_mode:documentary"],
  ["type_stance:hand-drawn", "mark_form:no-logo"],
  ["colour_logic:tonal-mono", "colour_logic:chroma-clash"]
];

// Licensed (OFL or Apache) families in the google/fonts repository, by stance.
// fonts.py fetches any of them. Always read the licence file it saves.
export const TYPE_LIBRARY = {
  "crisp-serif": ["Bodoni Moda", "Gloock", "Instrument Serif", "Libre Caslon Display", "Prata", "Noto Serif Display"],
  "soft-serif": ["Fraunces", "Young Serif", "Newsreader", "Besley", "Brygada 1918", "Petrona", "EB Garamond", "Gentium Book Plus", "Merriweather"],
  "grotesk-extreme": ["Schibsted Grotesk", "Familjen Grotesk", "Instrument Sans", "Host Grotesk", "Geist", "Hanken Grotesk", "Inter Tight"],
  "condensed-poster": ["Big Shoulders Display", "Sofia Sans Extra Condensed", "League Gothic", "Antonio", "Archivo"],
  "wide-extended": ["Unbounded", "Syne", "Krona One", "Archivo", "Anybody", "Bricolage Grotesque"],
  "mono-utility": ["IBM Plex Mono", "JetBrains Mono", "DM Mono", "Martian Mono", "Fragment Mono", "Geist Mono"],
  "slab-vernacular": ["Zilla Slab", "Alfa Slab One", "Rokkitt", "Bitter", "Danfo", "Ultra"],
  "hand-drawn": ["(draw the display lettering)"],
  "variable-kinetic": ["Roboto Flex", "Anybody", "Bricolage Grotesque", "Recursive", "Climate Crisis", "Danfo", "Ojuju"],
  // Faces measured to carry Twi, Ga, Ewe, Yoruba, Igbo and Hausa letters plus the cedi and naira (see type-coverage.json).
  "african-latin-ready": ["Unbounded", "Danfo", "Ojuju", "EB Garamond", "Gentium Book Plus", "Charis SIL", "Merriweather", "Noto Serif Display", "Inter Tight", "Andika"],
  text: ["Newsreader", "Literata", "Source Serif 4", "Spectral", "Instrument Sans", "Figtree", "Atkinson Hyperlegible Next", "Public Sans", "IBM Plex Sans", "Schibsted Grotesk", "Onest"],
  textSerif: ["Newsreader", "Literata", "Source Serif 4", "Spectral", "Gentium Book Plus", "Charis SIL", "EB Garamond", "Merriweather", "Noto Serif"],
  textSans: ["Instrument Sans", "Figtree", "Atkinson Hyperlegible Next", "Public Sans", "IBM Plex Sans", "Schibsted Grotesk", "Onest", "Source Sans 3", "Inter Tight", "Andika", "Fira Sans", "Noto Sans"]
};

// Faces that read as defaults. Not banned; they must be earned with a stated reason.
export const DEFAULT_FACES = ["Inter", "Poppins", "Montserrat", "Playfair Display", "Roboto", "Open Sans", "Lato", "Raleway", "Space Grotesk", "Bebas Neue", "Oswald", "Cormorant Garamond", "DM Sans", "Manrope", "Outfit", "Lobster", "Pacifico"];

// What every generated brand drifts toward. Goldweight's five defaults are included with credit.
export const GLOBAL_CLICHES = {
  goldweight_defaults: [
    "The artisan: cream ground, one terracotta accent, serif name, line icon of the two most obvious objects, tiny mono labels",
    "The startup: purple-to-blue gradient, lowercase rounded name, blob or swoosh",
    "The monogram: one letter in a circle or square",
    "The luxury: black and gold, thin capitals, very wide letter-spacing",
    "The generic Afro: kente stripe or Adinkra as decoration, earth browns, 'tribal' font, map of Africa, mask, baobab, sunset, drum"
  ],
  place: [
    "The national flag palette of the market used as brand colours (Ghana red, gold, green with a black star; Nigeria green and white; Kenya black, red and green; South Africa's six colours)",
    "A map outline of the country or city as the symbol",
    "A landmark silhouette (a monument, a skyline, a famous building) as the mark"
  ],
  ai_tells: [
    "Inter, Poppins or Montserrat as the display face with no reason",
    "Indigo or violet gradients, glass panels, glowing blobs",
    "Three equal rounded cards in a row",
    "Sparkle, brain or circuit icons; thin generic line icons",
    "A small uppercase tracked label above every block",
    "Everything centred, everything the same size apart",
    "Emoji in brand materials",
    "Words: elevate, seamless, unlock, empower, curated, journey, redefine, next-level"
  ]
};

// Sector clichés. `symbols`, `colours`, `type`, `phrases` are things to avoid unless the
// brief makes them specific. `penalise` lowers the weight of genome options the category overuses.
export const SECTORS = {
  hospitality: {
    match: ["hotel", "lodge", "guesthouse", "guest house", "inn", "resort", "hostel", "bnb", "b&b", "motel", "villa", "suites", "boutique stay"],
    symbols: ["key", "bed", "roofline or house", "crown", "door", "service bell", "laurel wreath", "crest", "monogram in a circle"],
    colours: ["navy and gold", "black and gold", "beige and taupe quiet luxury", "teal and white"],
    type: ["thin spaced capitals", "Playfair Display", "Cormorant", "Montserrat"],
    phrases: ["home away from home", "luxury redefined", "your oasis", "unforgettable stay", "experience"],
    penalise: { "type_stance": ["crisp-serif"], "mark_form": ["emblem", "ligature-monogram"], "colour_logic": ["tonal-mono"] }
  },
  food: {
    match: ["food", "restaurant", "kitchen", "chef", "eatery", "chop bar", "bistro", "cafe", "café", "bakery", "catering", "grill", "dining", "menu", "cook"],
    symbols: ["fork and knife", "chef hat", "steam swirls", "spoon", "leaf", "flame", "plate circle", "pot", "mortar and pestle as decoration"],
    colours: ["red and yellow", "terracotta and cream", "fresh green", "black and gold"],
    type: ["script logos", "Lobster", "Pacifico", "chalkboard fonts", "Playfair Display"],
    phrases: ["taste the difference", "made with love", "authentic", "farm to table", "mouth-watering", "delicious"],
    penalise: { "type_stance": ["hand-drawn"], "colour_logic": ["sampled-material"], "material": ["chalk", "kraft"] }
  },
  coffee: {
    match: ["coffee", "espresso", "roaster", "roastery", "tea house"],
    symbols: ["bean", "cup with steam", "mountain", "leaf"], colours: ["brown and kraft", "black and cream"],
    type: ["vintage badge", "script"], phrases: ["freshly brewed", "crafted with passion"],
    penalise: { "material": ["kraft"], "mark_form": ["emblem"] }
  },
  finance: {
    match: ["bank", "fintech", "finance", "payment", "payments", "invest", "insurance", "loan", "credit", "savings", "wallet", "momo", "advisory", "accounting"],
    symbols: ["upward arrow", "shield", "coin", "lion", "pillars", "graph line"], colours: ["navy and green", "bank blue", "black and gold"],
    type: ["geometric sans", "Montserrat"], phrases: ["secure your future", "trusted partner", "financial freedom", "empower"],
    penalise: { "colour_logic": ["one-owned-colour"], "type_stance": ["wide-extended"] }
  },
  tech: {
    match: ["software", "saas", "app", "platform", "ai", "startup", "tech", "cloud", "api", "developer"],
    symbols: ["sparkle", "brain", "circuit", "node graph", "blob", "infinity", "cursor"], colours: ["purple-blue gradient", "indigo", "electric blue on dark"],
    type: ["Inter", "Poppins", "lowercase rounded sans"], phrases: ["seamless", "unlock", "AI-powered", "next-gen", "supercharge", "empower"],
    penalise: { "type_stance": ["grotesk-extreme", "mono-utility"], "image_mode": ["generative"], "colour_logic": ["day-night"] }
  },
  health: {
    match: ["health", "clinic", "wellness", "hospital", "pharmacy", "therapy", "healthcare", "medical", "yoga", "mental health"],
    symbols: ["leaf", "lotus", "heart", "hands", "cross", "ECG line", "person in circle"], colours: ["mint", "teal", "sage", "lavender"],
    type: ["thin rounded sans"], phrases: ["holistic", "wellbeing journey", "nurture", "your best self"],
    penalise: { "colour_logic": ["tonal-mono"], "image_mode": ["line-illustration"] }
  },
  beauty: {
    match: ["beauty", "salon", "skincare", "cosmetic", "hair", "nail", "barber", "spa"],
    symbols: ["leaf", "drop", "face profile", "mirror", "comb"], colours: ["blush pink", "rose gold", "beige"],
    type: ["thin serif capitals", "script"], phrases: ["glow", "radiant", "pamper", "self-care"],
    penalise: { "type_stance": ["crisp-serif"], "colour_logic": ["tonal-mono"] }
  },
  education: {
    match: ["school", "academy", "education", "learning", "course", "tutor", "university", "college", "training"],
    symbols: ["book", "graduation cap", "owl", "light bulb", "pencil", "torch"], colours: ["blue", "primary colours"],
    type: ["rounded sans", "comic fonts"], phrases: ["empowering minds", "unlock potential", "future leaders"],
    penalise: { "colour_logic": ["colour-code"] }
  },
  property: {
    match: ["real estate", "property", "construction", "homes", "realty", "builder"],
    symbols: ["roofline", "house", "key", "skyline", "crane", "door"], colours: ["navy", "orange and grey", "black and gold"],
    type: ["geometric capitals"], phrases: ["dream home", "building the future"],
    penalise: { "mark_form": ["object-silhouette"], "image_mode": ["documentary"] }
  },
  fashion: {
    match: ["fashion", "clothing", "apparel", "boutique", "tailor", "couture", "wear"],
    symbols: ["hanger", "needle", "monogram in a circle", "dress silhouette"], colours: ["black and white only", "beige"],
    type: ["Didone capitals", "wide tracked sans"], phrases: ["timeless elegance", "effortless"],
    penalise: { "type_stance": ["crisp-serif", "wide-extended"] }
  },
  agriculture: {
    match: ["farm", "agric", "agro", "harvest", "crop", "cocoa", "seed", "poultry", "fresh produce"],
    symbols: ["leaf", "sun", "wheat", "tractor", "field lines", "sprout in a circle"], colours: ["green and yellow", "earth brown"],
    type: ["rustic slab"], phrases: ["from our farm", "nature's best"],
    penalise: { "colour_logic": ["sampled-material"], "image_mode": ["line-illustration"] }
  },
  logistics: {
    match: ["logistics", "delivery", "courier", "shipping", "transport", "freight", "dispatch", "ride"],
    symbols: ["arrow", "globe", "truck", "speed lines", "pin"], colours: ["blue and orange", "red"],
    type: ["italic sans"], phrases: ["fast and reliable", "on time, every time"],
    penalise: { "device": ["route-line"], "motion": ["conveyor"] }
  },
  faith: {
    match: ["church", "ministry", "mosque", "faith", "chapel", "fellowship", "worship", "gospel"],
    symbols: ["cross with rays", "dove", "flame", "glow", "praying hands", "globe"], colours: ["gold and purple", "glitter textures"],
    type: ["script", "drop shadows"], phrases: ["impacting lives", "raising champions"],
    penalise: { "type_stance": ["hand-drawn"] }
  },
  events: {
    match: ["event", "festival", "concert", "music", "party", "conference", "nightlife", "club", "summit"],
    symbols: ["microphone", "sound wave", "confetti", "spotlight"], colours: ["neon purple and pink", "black and gold"],
    type: ["glitch fonts", "neon script"], phrases: ["don't miss out", "the ultimate experience"],
    penalise: { "colour_logic": ["chroma-clash"], "material": ["light"] }
  },
  nonprofit: {
    match: ["ngo", "nonprofit", "non-profit", "charity", "foundation", "advocacy", "community", "initiative"],
    symbols: ["hands", "heart", "globe", "people in a circle", "tree"], colours: ["blue and green", "warm orange"],
    type: ["friendly rounded sans"], phrases: ["making a difference", "together we can", "empowering communities"],
    penalise: { "image_mode": ["documentary"] }
  },
  legal: {
    match: ["law", "legal", "attorney", "consulting", "consultancy", "advisors", "partners", "audit"],
    symbols: ["scales", "pillars", "gavel", "monogram"], colours: ["navy", "burgundy", "gold"],
    type: ["Trajan-like capitals"], phrases: ["excellence", "integrity"],
    penalise: { "type_stance": ["crisp-serif"], "mark_form": ["ligature-monogram"] }
  },
  kids: {
    match: ["kids", "children", "toy", "toys", "baby", "nursery", "creche"],
    symbols: ["rainbow", "balloon", "star", "crayon", "smiling sun"], colours: ["primary colours", "pastel rainbow"],
    type: ["comic fonts", "bubbly rounded"], phrases: ["fun", "magical"],
    penalise: { "colour_logic": ["chroma-clash"] }
  },
  fitness: {
    match: ["gym", "fitness", "sport", "athletic", "running", "football"],
    symbols: ["dumbbell", "flame", "lightning", "muscle arm"], colours: ["black and neon", "red and black"],
    type: ["italic heavy sans"], phrases: ["no pain no gain", "unleash", "beast mode"],
    penalise: { "type_stance": ["condensed-poster"], "motion": ["stamp-hit"] }
  },
  energy: {
    match: ["energy", "solar", "power", "electric", "utility", "fuel", "oil", "gas"],
    symbols: ["lightning", "sun", "leaf", "plug", "drop"], colours: ["green and yellow", "orange"],
    type: ["geometric sans"], phrases: ["powering tomorrow", "clean future"],
    penalise: { "colour_logic": ["one-owned-colour"] }
  },
  retail: {
    match: ["shop", "store", "retail", "marketplace", "ecommerce", "e-commerce", "mall", "supermarket"],
    symbols: ["bag", "cart", "tag", "storefront awning"], colours: ["red", "orange"],
    type: ["rounded sans"], phrases: ["best deals", "shop now"],
    penalise: { "composition": ["ledger-table"] }
  }
};
