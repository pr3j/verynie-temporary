/**
 * The brand-strategy model, in both directions.
 *
 * Forward: a palette goes in, and the directions it reads as come out. That is
 * `scoreAgainst`.
 *
 * Reverse: pick a direction and ask which colors serve it. That is `rankSolos`,
 * `rankCombos` and `bestInBranch`. Both directions read the same nine
 * dimensions, so they can never contradict each other.
 *
 * Two things about the vocabulary, because it trips people up:
 *
 *  1. The twelve directions are the standard brand archetypes (the Jungian set
 *     popularised by Mark and Pearson). They are not made up, but their
 *     traditional names say nothing on their own, so every entry leads with a
 *     plain description of the situation it is for. The traditional name is
 *     kept alongside as `canon` so it still lines up with every brand book.
 *
 *  2. Every weight below is a directional judgement about color, not
 *     market research, and the scores are a heuristic. They are useful for
 *     narrowing a field of 458 colors down to a handful worth looking at.
 */
import { clamp, hexToRgb, rgbToHsl } from "./colorKit";
import { COLOR_ROOT, collectLeavesUnique, type ColorNode } from "./colorFamilies";

export type Dims = {
  premium: number;
  luxury: number;
  energy: number;
  calm: number;
  trust: number;
  playful: number;
  warmth: number;
  organic: number;
  depth: number;
};

export const DIM_ORDER = [
  "premium",
  "luxury",
  "energy",
  "calm",
  "trust",
  "playful",
  "warmth",
  "organic",
  "depth",
] as const;

export const DIM_LABEL: Record<(typeof DIM_ORDER)[number], string> = {
  premium: "Premium",
  luxury: "Luxurious",
  energy: "Energetic",
  calm: "Calming",
  trust: "Trustworthy",
  playful: "Playful",
  warmth: "Warm",
  organic: "Natural",
  depth: "Deep",
};

/** One sentence on what each dimension is actually measuring. */
export const DIM_HINT: Record<(typeof DIM_ORDER)[number], string> = {
  premium: "Does it read as expensive and considered?",
  luxury: "Does it read as rich, deep and indulgent?",
  energy: "Is it loud, saturated and active?",
  calm: "Is it quiet, gentle and low-arousal?",
  trust: "Is it steady, familiar and dependable?",
  playful: "Is it light, fun and irreverent?",
  warmth: "Is the hue temperature warm rather than cool?",
  organic: "Does it read as natural and earthy rather than synthetic?",
  depth: "Is it dark and grounded rather than light and airy?",
};

/**
 * A direction a brand can take, with the situation it belongs to spelled out.
 */
export interface Brief {
  id: string;
  /** Plain description of the situation. This is what the UI leads with. */
  name: string;
  /** The traditional archetype name, for cross-referencing brand literature. */
  canon?: string;
  /** What this direction actually is, in ordinary words. */
  means?: string;
  /** The promise the brand is making to the customer. */
  says?: string;
  /** Situations and categories where this works. */
  goodFor?: string[];
  /** The failure mode to watch for. */
  watchOut?: string;
  /** Brands commonly cited as examples of this direction. */
  examples?: string[];
  w: Partial<Dims>;
}

export const ARCHETYPES: Brief[] = [
  {
    id: "innocent",
    name: "Simple, honest, upbeat",
    canon: "The Innocent",
    means: "Nothing complicated and nothing to hide. Speaks plainly, promises one simple good thing, and means it.",
    says: "You will be fine. This does not have to be difficult.",
    goodFor: ["Everyday food and drink", "Family and baby brands", "Wellbeing and healthcare", "Anything that must feel trustworthy and unpretentious"],
    watchOut: "Reads bland when everyone else in the category is doing the same thing.",
    examples: ["Coca-Cola", "Dove", "Innocent Drinks"],
    w: { premium: -0.2, luxury: -0.4, energy: -0.3, calm: 0.6, trust: 0.6, playful: 0.3, warmth: 0.4, organic: 0.3, depth: -0.6 },
  },
  {
    id: "sage",
    name: "Evidence and expertise",
    canon: "The Sage",
    means: "The one in the room who has done the reading. Leads with proof, data and craft instead of excitement.",
    says: "Here is the truth, and we can show our working.",
    goodFor: ["Software and developer tooling", "News, education and research", "Financial and legal advice", "Specialist equipment"],
    watchOut: "Can read cold, or preachy.",
    examples: ["Google", "BBC", "The Economist"],
    w: { premium: 0.3, luxury: 0.1, energy: -0.5, calm: 0.4, trust: 0.8, playful: -0.5, warmth: -0.4, organic: -0.2, depth: 0.3 },
  },
  {
    id: "explorer",
    name: "Freedom and discovery",
    canon: "The Explorer",
    means: "For people who would rather find out for themselves. Sells the journey and the open door, not the safety net.",
    says: "Go and see for yourself. Nothing here is off limits.",
    goodFor: ["Outdoor and travel", "Adventure gear", "Automotive and off-road", "Independent platforms and tools"],
    watchOut: "Reads restless, or as if it does not care about being reliable.",
    examples: ["Jeep", "Patagonia", "Land Rover"],
    w: { premium: -0.1, luxury: -0.3, energy: 0.7, calm: -0.4, trust: 0.1, playful: 0.3, warmth: 0.2, organic: 0.6, depth: 0.2 },
  },
  {
    id: "outlaw",
    name: "Rule-breaking and defiant",
    canon: "The Outlaw",
    means: "Takes a side against something. Deliberately uncomfortable, loud, and never corporate.",
    says: "Break the rules. Do not be like them.",
    goodFor: ["Streetwear and youth culture", "Disruptor startups", "Music, gaming and nightlife", "Challenger brands in dull categories"],
    watchOut: "Alienates as easily as it attracts, and dates fast.",
    examples: ["Harley-Davidson", "Diesel", "Liquid Death"],
    w: { premium: -0.3, luxury: -0.2, energy: 0.6, calm: -0.7, trust: -0.4, playful: 0.2, warmth: -0.1, organic: -0.2, depth: 0.7 },
  },
  {
    id: "magician",
    name: "Transformation and wonder",
    canon: "The Magician",
    means: "The brand that changes what is possible for you. Mystery, precision, and a reveal you are meant to remember.",
    says: "This will change the outcome for you.",
    goodFor: ["Technology with a wow moment", "Beauty and skincare", "Premium drinks and spirits", "Health and life-changing services"],
    watchOut: "Overpromises, and people stop believing the reveal.",
    examples: ["Disney", "Dyson", "Tesla"],
    w: { premium: 0.5, luxury: 0.5, energy: 0.3, calm: -0.2, trust: 0.1, playful: 0.3, warmth: -0.3, organic: -0.3, depth: 0.7 },
  },
  {
    id: "hero",
    name: "Courage and achievement",
    canon: "The Hero",
    means: "Improvement through effort. Honest about the work involved, proud of the result.",
    says: "You can do this. Here is the tool.",
    goodFor: ["Sport and fitness", "Performance products", "Insurance and protection", "Recruitment and training"],
    watchOut: "Shouts, which makes it hard to be subtle with it.",
    examples: ["Nike", "Adidas", "FedEx"],
    w: { premium: 0.3, luxury: 0.1, energy: 0.7, calm: -0.1, trust: 0.5, playful: -0.2, warmth: 0.2, organic: -0.2, depth: 0.5 },
  },
  {
    id: "lover",
    name: "Desire and intimacy",
    canon: "The Lover",
    means: "Sensory and personal. Sells how something makes you feel close to other people, and to yourself.",
    says: "You deserve this, and it feels good.",
    goodFor: ["Fashion and accessories", "Fragrance and cosmetics", "Desserts and indulgences", "Hospitality and spas"],
    watchOut: "Can tip into being only about looks.",
    examples: ["Chanel", "Godiva", "Victoria's Secret"],
    w: { premium: 0.5, luxury: 0.6, energy: 0.2, calm: 0.1, trust: 0.1, playful: 0.3, warmth: 0.6, organic: 0.1, depth: 0.5 },
  },
  {
    id: "jester",
    name: "Fun, irreverent, never serious",
    canon: "The Jester",
    means: "The one that makes people laugh. Humour is the whole strategy, and it refuses to be po-faced about anything.",
    says: "Do not take this so seriously.",
    goodFor: ["Snacks and soft drinks", "Games and toys", "Youth and social products", "Advertising-led consumer brands"],
    watchOut: "Hard to be trusted for anything serious afterwards.",
    examples: ["Old Spice", "M&M's", "Duolingo"],
    w: { premium: -0.4, luxury: -0.3, energy: 0.6, calm: -0.3, trust: -0.3, playful: 0.9, warmth: 0.3, organic: -0.2, depth: -0.4 },
  },
  {
    id: "everyman",
    name: "Ordinary, fair, relatable",
    canon: "The Everyman",
    means: "Nobody here is special, and that is the point. Plain speaking, fair prices, no airs.",
    says: "We are just like you, and this is a fair deal.",
    goodFor: ["Retail and marketplaces", "Value and budget ranges", "Public services", "Utilities and logistics"],
    watchOut: "Nothing left for anyone to remember.",
    examples: ["IKEA", "eBay", "Target"],
    w: { premium: -0.3, luxury: -0.5, energy: 0.1, calm: 0.3, trust: 0.6, playful: 0.1, warmth: 0.3, organic: 0.0, depth: -0.4 },
  },
  {
    id: "caregiver",
    name: "Care and protection",
    canon: "The Caregiver",
    means: "Reassurance and looking after people. Softer edges, warmer tones, nothing aggressive anywhere.",
    says: "We will look after you.",
    goodFor: ["Healthcare and pharma", "Insurance and safety", "Childcare and education", "Charity and community work"],
    watchOut: "Can read institutional, or patronising.",
    examples: ["Johnson & Johnson", "Volvo", "UNICEF"],
    w: { premium: 0.2, luxury: 0.1, energy: -0.4, calm: 0.7, trust: 0.7, playful: 0.1, warmth: 0.6, organic: 0.4, depth: -0.4 },
  },
  {
    id: "ruler",
    name: "Control and status",
    canon: "The Ruler",
    means: "Order, authority, and quality that is shown rather than explained. Few colors, used perfectly.",
    says: "Only the best will do. You are in control.",
    goodFor: ["Luxury goods and cars", "Premium finance and banking", "Hotels and travel", "Enterprise and industrial"],
    watchOut: "Feels distant, and can look old-fashioned.",
    examples: ["Rolex", "Mercedes-Benz", "American Express"],
    w: { premium: 0.8, luxury: 0.7, energy: -0.2, calm: 0.4, trust: 0.5, playful: -0.6, warmth: -0.3, organic: -0.2, depth: 0.8 },
  },
  {
    id: "creator",
    name: "Originality and self-expression",
    canon: "The Creator",
    means: "Gives people the tools and the room to make something of their own. Values craft over polish.",
    says: "Make it yours. Nothing here is finished for you.",
    goodFor: ["Design tools and software", "Arts, crafts and media", "Fashion and print", "Independent studios"],
    watchOut: "Can be too precious about the work itself.",
    examples: ["Lego", "Adobe", "Moleskine"],
    w: { premium: 0.2, luxury: 0.2, energy: 0.3, calm: 0.0, trust: -0.1, playful: 0.5, warmth: 0.1, organic: 0.4, depth: 0.3 },
  },
];

export const INDUSTRIES: Brief[] = [
  { id: "tech", name: "Tech & SaaS", means: "Software people rely on daily. Calm, capable, quietly confident.", w: { premium: 0.3, luxury: 0.0, energy: 0.2, calm: 0.2, trust: 0.6, playful: 0.0, warmth: -0.4, organic: -0.3, depth: 0.2 } },
  { id: "ai", name: "AI & Data", means: "New, technical, still proving itself. Precise and slightly futuristic.", w: { premium: 0.4, luxury: 0.1, energy: 0.2, calm: 0.1, trust: 0.4, playful: -0.1, warmth: -0.5, organic: -0.4, depth: 0.4 } },
  { id: "finance", name: "Finance & Insurance", means: "Other people's money and risk. Boring is a compliment here.", w: { premium: 0.5, luxury: 0.3, energy: -0.3, calm: 0.4, trust: 0.8, playful: -0.6, warmth: -0.3, organic: -0.3, depth: 0.5 } },
  { id: "legal", name: "Legal & Professional Services", means: "Advice where the stakes are high. Restrained, formal, unhurried.", w: { premium: 0.5, luxury: 0.3, energy: -0.4, calm: 0.4, trust: 0.8, playful: -0.6, warmth: -0.4, organic: -0.4, depth: 0.6 } },
  { id: "health", name: "Health & Medical", means: "Clinical care. Clean, legible and never alarming.", w: { premium: 0.1, luxury: -0.1, energy: -0.3, calm: 0.7, trust: 0.7, playful: 0.0, warmth: 0.1, organic: 0.2, depth: -0.1 } },
  { id: "wellness", name: "Wellness & Fitness", means: "Personal improvement. Motivating, natural, aspirational without being severe.", w: { premium: 0.1, luxury: 0.1, energy: 0.4, calm: 0.4, trust: 0.3, playful: 0.2, warmth: 0.1, organic: 0.7, depth: -0.1 } },
  { id: "food", name: "Food & Beverage", means: "Appetite. Warmth, freshness and flavour you can read at a glance.", w: { premium: 0.1, luxury: 0.0, energy: 0.5, calm: 0.0, trust: 0.2, playful: 0.4, warmth: 0.7, organic: 0.6, depth: 0.1 } },
  { id: "hospitality", name: "Hospitality & Travel", means: "Being looked after somewhere else. Inviting, warm, a little indulgent.", w: { premium: 0.3, luxury: 0.4, energy: 0.2, calm: 0.4, trust: 0.4, playful: 0.3, warmth: 0.5, organic: 0.4, depth: 0.1 } },
  { id: "retail", name: "Retail & E-commerce", means: "Volume and clarity. The product is the hero, the interface stays out of the way.", w: { premium: -0.1, luxury: -0.2, energy: 0.4, calm: 0.1, trust: 0.4, playful: 0.3, warmth: 0.1, organic: -0.1, depth: -0.1 } },
  { id: "luxury", name: "Luxury & Fashion", means: "Scarcity and taste. Restraint, depth and no visible effort.", w: { premium: 0.8, luxury: 0.8, energy: -0.1, calm: 0.2, trust: 0.2, playful: -0.2, warmth: -0.1, organic: 0.0, depth: 0.8 } },
  { id: "beauty", name: "Beauty & Cosmetics", means: "Personal, sensory, often photographic. Flattering rather than bold.", w: { premium: 0.4, luxury: 0.5, energy: 0.1, calm: 0.3, trust: 0.2, playful: 0.3, warmth: 0.5, organic: 0.3, depth: 0.2 } },
  { id: "sports", name: "Sports & Outdoor", means: "Effort and movement. High energy outdoors, precise indoors.", w: { premium: 0.1, luxury: 0.0, energy: 0.7, calm: 0.1, trust: 0.3, playful: 0.2, warmth: 0.1, organic: 0.5, depth: 0.3 } },
  { id: "auto", name: "Automotive", means: "Engineering and status at once. Metallic, weighted, machined.", w: { premium: 0.4, luxury: 0.3, energy: 0.4, calm: 0.1, trust: 0.5, playful: 0.1, warmth: -0.1, organic: 0.0, depth: 0.6 } },
  { id: "kids", name: "Children & Education", means: "Young eyes, short attention. Bright, clear, harmless.", w: { premium: -0.3, luxury: -0.4, energy: 0.4, calm: 0.2, trust: 0.4, playful: 0.7, warmth: 0.5, organic: 0.2, depth: -0.5 } },
  { id: "eco", name: "Sustainability & Eco", means: "Doing less harm. Natural, grounded, allergic to artificial brightness.", w: { premium: 0.0, luxury: -0.1, energy: -0.1, calm: 0.6, trust: 0.5, playful: 0.1, warmth: 0.1, organic: 0.9, depth: -0.1 } },
  { id: "nonprofit", name: "Nonprofit & Community", means: "A cause before a company. Warm, human, credible rather than slick.", w: { premium: -0.1, luxury: -0.2, energy: 0.1, calm: 0.5, trust: 0.7, playful: 0.1, warmth: 0.5, organic: 0.4, depth: -0.2 } },
  { id: "creative", name: "Creative & Entertainment", means: "Culture and attention. Expressive, energetic, unafraid of colour.", w: { premium: 0.1, luxury: 0.1, energy: 0.6, calm: -0.3, trust: -0.1, playful: 0.6, warmth: 0.2, organic: 0.1, depth: 0.3 } },
  { id: "gaming", name: "Gaming & Esports", means: "Dark interfaces and saturated accents. Built for a screen at night.", w: { premium: 0.1, luxury: 0.0, energy: 0.8, calm: -0.4, trust: -0.1, playful: 0.6, warmth: -0.4, organic: -0.4, depth: 0.7 } },
  { id: "property", name: "Real Estate & Property", means: "Large, slow, expensive purchases. Calm confidence and warm neutrals.", w: { premium: 0.4, luxury: 0.3, energy: -0.2, calm: 0.6, trust: 0.6, playful: -0.4, warmth: 0.3, organic: 0.3, depth: 0.2 } },
  { id: "industrial", name: "Industrial & B2B", means: "Sold to a committee, not a crowd. Reliable, plain, engineered.", w: { premium: 0.3, luxury: 0.1, energy: -0.1, calm: 0.3, trust: 0.7, playful: -0.5, warmth: -0.4, organic: -0.2, depth: 0.6 } },
];

/* Heuristic, clearly-labeled scoring model, not a scientific instrument. */
export function colorScores(hex: string): Dims {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  const hueDist = (target: number) => { const d = Math.abs(h - target); return Math.min(d, 360 - d); };
  const closeness = (target: number, width: number) => clamp(1 - hueDist(target) / width, 0, 1);

  const luxury = clamp(
    0.45 * closeness(280, 90) +
    0.25 * (1 - s / 100) * (l < 55 ? 1 : 0.4) +
    0.3 * (l < 35 ? 1 : l < 55 ? 0.6 : 0.15),
    0, 1
  ) * 100;

  const energy = clamp(
    0.5 * (s / 100) +
    0.3 * closeness(35, 70) +
    0.2 * (l > 40 && l < 75 ? 1 : 0.3),
    0, 1
  ) * 100;

  const calm = clamp(
    0.4 * closeness(190, 80) +
    0.3 * (1 - s / 100) +
    0.3 * (l > 45 && l < 85 ? 1 : 0.4),
    0, 1
  ) * 100;

  const trust = clamp(
    0.5 * closeness(215, 60) +
    0.3 * (l > 25 && l < 70 ? 1 : 0.3) +
    0.2 * (1 - Math.abs(s - 55) / 100),
    0, 1
  ) * 100;

  const playful = clamp(
    0.4 * (s / 100) +
    0.3 * (l > 55 ? 1 : 0.3) +
    0.3 * (closeness(30, 40) + closeness(320, 40) + closeness(90, 40)),
    0, 1
  ) * 100;

  const premium = clamp((luxury * 0.6 + (100 - energy) * 0.15 + trust * 0.25) / 100, 0, 1) * 100;

  // Temperature is mostly hue, but a grey has no temperature at all, so
  // saturation pulls the reading back to neutral.
  const warmRaw = clamp(0.55 * closeness(35, 115) + 0.45 * closeness(352, 85), 0, 1) * 100;
  const warmth = clamp(50 + (warmRaw - 50) * clamp(s / 45, 0, 1), 0, 100);

  // Natural means earth hues, or failing that, low saturation and weight.
  const earthHue = Math.max(closeness(70, 130), closeness(25, 90));
  const organic = clamp(0.45 * earthHue + 0.3 * (1 - s / 100) + 0.25 * (l < 60 ? 1 : 0.35), 0, 1) * 100;

  // Depth is simply how far from white the color sits.
  const depth = clamp(100 - l, 0, 100);

  return {
    premium: Math.round(premium), luxury: Math.round(luxury), energy: Math.round(energy),
    calm: Math.round(calm), trust: Math.round(trust), playful: Math.round(playful),
    warmth: Math.round(warmth), organic: Math.round(organic), depth: Math.round(depth),
  };
}

/** How well a palette's average profile lines up with each brief in a list. */
export function scoreAgainst(avgScores: Partial<Dims>, list: Brief[]): (Brief & { score: number })[] {
  const norm: Record<string, number> = {};
  Object.keys(avgScores).forEach((k) => (norm[k] = ((avgScores as Record<string, number>)[k] - 50) / 50));
  return list
    .map((item) => {
      let dot = 0, wsum = 0;
      Object.keys(item.w).forEach((k) => {
        const w = (item.w as Record<string, number>)[k];
        dot += w * (norm[k] || 0);
        wsum += Math.abs(w);
      });
      return { ...item, score: Math.round(clamp(50 + (dot / wsum) * 50, 0, 100)) };
    })
    .sort((a, b) => b.score - a.score);
}

export function averagePaletteScores(hexes: string[]): Dims {
  const acc: Dims = { premium: 0, luxury: 0, energy: 0, calm: 0, trust: 0, playful: 0, warmth: 0, organic: 0, depth: 0 };
  hexes.forEach((hex) => {
    const s = colorScores(hex);
    DIM_ORDER.forEach((d) => (acc[d] += s[d]));
  });
  const n = Math.max(1, hexes.length);
  DIM_ORDER.forEach((d) => (acc[d] = Math.round(acc[d] / n)));
  return acc;
}

/* --------------------------------------------------------------------------
   The reverse direction: pick the direction, then look for the colors.
   -------------------------------------------------------------------------- */

/**
 * The weights of a chosen direction. One archetype, one suitability, or both at
 * once averaged together, which is the point: "control and status" inside
 * "sustainability" is a real brief and it is not on anybody's list.
 */
export function briefWeights(archetypeId: string | null, industryId: string | null): Partial<Dims> | null {
  const picks: Brief[] = [];
  if (archetypeId) {
    const a = ARCHETYPES.find((x) => x.id === archetypeId);
    if (a) picks.push(a);
  }
  if (industryId) {
    const i = INDUSTRIES.find((x) => x.id === industryId);
    if (i) picks.push(i);
  }
  if (picks.length === 0) return null;
  const out: Partial<Dims> = {};
  DIM_ORDER.forEach((d) => {
    out[d] = picks.reduce((sum, p) => sum + (p.w[d] ?? 0), 0) / picks.length;
  });
  return out;
}

/** The nine-dimension profile a brief is asking for, on the same scale as `colorScores`. */
export function briefTarget(weights: Partial<Dims>): Dims {
  const out: Partial<Dims> = {};
  DIM_ORDER.forEach((d) => {
    const w = weights[d] ?? 0;
    // A strong weight pushes the target to the far end of the axis; a weak one
    // barely moves it off neutral.
    out[d] = clamp(50 + Math.sign(w) * 50 * Math.min(1, Math.abs(w) / 0.8), 0, 100);
  });
  return {
    premium: out.premium ?? 50, luxury: out.luxury ?? 50, energy: out.energy ?? 50,
    calm: out.calm ?? 50, trust: out.trust ?? 50, playful: out.playful ?? 50,
    warmth: out.warmth ?? 50, organic: out.organic ?? 50, depth: out.depth ?? 50,
  };
}

/** How well one color matches a set of brief weights. Same math as the forward direction. */
export function fitOf(hex: string, weights: Partial<Dims>): number {
  return scoreAgainst(colorScores(hex), [{ id: "target", name: "target", w: weights }])[0].score;
}

export interface RankedColor {
  id: string;
  name: string;
  hex: string;
  score: number;
}

let poolCache: { id: string; name: string; hex: string }[] | null = null;

/** Every named color in the tree, resolved once and deduplicated by hex. */
export function colorPool(): { id: string; name: string; hex: string }[] {
  if (poolCache) return poolCache;
  const seen = new Set<string>();
  const out: { id: string; name: string; hex: string }[] = [];
  COLOR_ROOT.forEach((world) =>
    collectLeavesUnique(world).forEach((leaf) => {
      const key = leaf.hex.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ id: leaf.id, name: leaf.name, hex: leaf.hex });
    })
  );
  poolCache = out;
  return poolCache;
}

/** Every named color, best fit first. */
export function rankSolos(weights: Partial<Dims>, limit = 24): RankedColor[] {
  return colorPool()
    .map((c) => ({ ...c, score: fitOf(c.hex, weights) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** The single best-fitting color anywhere under a branch, for labelling the walk. */
export function bestInBranch(node: ColorNode, weights: Partial<Dims>): RankedColor | null {
  let best: RankedColor | null = null;
  collectLeavesUnique(node).forEach((leaf) => {
    const score = fitOf(leaf.hex, weights);
    if (!best || score > best.score) best = { id: leaf.id, name: leaf.name, hex: leaf.hex, score };
  });
  return best;
}

/** The dimension a brief leans on hardest, and the one it pushes back against. */
export function strongestDims(weights: Partial<Dims>, count = 3): { dim: (typeof DIM_ORDER)[number]; w: number }[] {
  return DIM_ORDER
    .map((dim) => ({ dim, w: weights[dim] ?? 0 }))
    .filter((x) => Math.abs(x.w) > 0.15)
    .sort((a, b) => Math.abs(b.w) - Math.abs(a.w))
    .slice(0, count);
}

/* --------------------------------------------------------------------------
   Combos.
   -------------------------------------------------------------------------- */

/** The harmonies worth generating when you are searching, rather than browsing. */
export const COMBO_HARMONIES = [
  "analogous",
  "complementary",
  "splitComplementary",
  "triadic",
  "square",
  "monochromatic",
  "shades",
  "tints",
] as const;

export interface Combo {
  id: string;
  harmony: string;
  base: string;
  baseName: string;
  colors: string[];
  score: number;
  fit: number;
  spread: number;
}

/** How varied a set of colors is. Two identical colors are worth nothing. */
function spreadOf(hexes: string[]): number {
  const hsl = hexes.map((h) => rgbToHsl(hexToRgb(h)));
  let hueMax = 0;
  for (let i = 0; i < hsl.length; i++) {
    for (let j = i + 1; j < hsl.length; j++) {
      const d = Math.abs(hsl[i].h - hsl[j].h);
      hueMax = Math.max(hueMax, Math.min(d, 360 - d));
    }
  }
  const light = hsl.map((x) => x.l);
  const lightSpan = Math.max(...light) - Math.min(...light);
  return clamp(0.65 * (hueMax / 150) + 0.35 * (lightSpan / 45), 0, 1);
}

/**
 * Builds combos from a set of candidate base colors and keeps the ones that fit
 * the brief best. `generate` is the app's existing harmony engine, passed in so
 * there is only ever one implementation of that math.
 *
 * Near-duplicates are collapsed by base hue and harmony, otherwise the top of
 * the list would just be five shades of the same blue.
 */
export function rankCombos(
  weights: Partial<Dims>,
  bases: RankedColor[],
  generate: (baseHex: string, harmony: string, count: number) => string[],
  limit = 12,
  size = 5
): Combo[] {
  const seen = new Set<string>();
  const combos: Combo[] = [];

  bases.forEach((base) => {
    const { h } = rgbToHsl(hexToRgb(base.hex));
    const hueBucket = Math.floor((((h % 360) + 360) % 360) / 6);
    COMBO_HARMONIES.forEach((harmony) => {
      const key = `${hueBucket}-${harmony}`;
      if (seen.has(key)) return;
      let hexes: string[] = [];
      try {
        hexes = generate(base.hex, harmony, size).slice(0, size);
      } catch {
        return;
      }
      if (hexes.length < 2) return;
      seen.add(key);
      const fit = scoreAgainst(averagePaletteScores(hexes), [{ id: "target", name: "target", w: weights }])[0].score;
      const spread = spreadOf(hexes);
      combos.push({
        id: `${base.hex}-${harmony}`,
        harmony,
        base: base.hex,
        baseName: base.name,
        colors: hexes,
        fit,
        spread,
        // Fit does most of the work. Spread is a nudge so a high-scoring combo
        // is also a usable one rather than five near-identical swatches.
        score: Math.round(clamp(fit * 0.85 + spread * 100 * 0.15, 0, 100)),
      });
    });
  });

  return combos.sort((a, b) => b.score - a.score).slice(0, limit);
}
