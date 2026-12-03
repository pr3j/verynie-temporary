/**
 * The color family tree behind the explorer.
 *
 * The point of that screen is to start somewhere obvious (red, blue, grey,
 * brown) and keep narrowing until something fits, instead of being handed a
 * wall of swatches with no structure. So the tree is deliberately uneven: a
 * handful of wide branches at the top, and real detail once you are inside
 * one.
 *
 * Each node carries one representative color. A leaf is a single named color.
 * A branch is a group whose own color is the average of what is under it.
 */
import { hexToHsl, hslToHex, rgbToHex, hexToRgb, clamp, uid } from "./colorKit";

export interface ColorNode {
  id: string;
  name: string;
  hex: string;
  /** One line about what this group is for. */
  note: string;
  children?: ColorNode[];
}

let seq = 0;
const nextId = () => `fam-${++seq}`;

function leaf(name: string, hex: string, note = ""): ColorNode {
  return { id: nextId(), name, hex, note };
}

/** Builds a named ramp: the same hue taken darker and lighter in even steps. */
function ramp(
  baseHue: number,
  saturation: number,
  from: number,
  to: number,
  count: number,
  namer: (t: number, l: number) => string
): ColorNode[] {
  const out: ColorNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const l = from + (to - from) * t;
    const hex = hslToHex({ h: baseHue, s: saturation, l });
    out.push(leaf(namer(t, l), hex));
  }
  return out;
}

function branch(name: string, note: string, children: ColorNode[], hex?: string): ColorNode {
  return { id: nextId(), name, hex: hex || averageHex(children), note, children };
}

export function averageHex(children: ColorNode[]): string {
  const pool = children.flatMap((c) => (c.children ? collectLeaves(c).map((l) => l.hex) : [c.hex]));
  if (pool.length === 0) return "#888888";
  const totals = pool.reduce(
    (acc, hex) => {
      const { r, g, b } = hexToRgb(hex);
      return { r: acc.r + r, g: acc.g + g, b: acc.b + b };
    },
    { r: 0, g: 0, b: 0 }
  );
  const n = pool.length;
  return rgbToHex({ r: totals.r / n, g: totals.g / n, b: totals.b / n });
}

export function collectLeaves(node: ColorNode): ColorNode[] {
  if (!node.children || node.children.length === 0) return [node];
  return node.children.flatMap(collectLeaves);
}

/** Every named color under a node, deduplicated by hex, for the flat view. */
export function collectLeavesUnique(node: ColorNode): ColorNode[] {
  const seen = new Set<string>();
  const out: ColorNode[] = [];
  collectLeaves(node).forEach((l) => {
    if (!seen.has(l.hex.toLowerCase())) {
      seen.add(l.hex.toLowerCase());
      out.push(l);
    }
  });
  return out;
}

/* --------------------------------------------------------------------------
   A helper for the common case: one hue family with a few tonal ranges, each
   of which contains a handful of real-world names.
   -------------------------------------------------------------------------- */

interface RangeSpec {
  name: string;
  note: string;
  s: [number, number];
  l: [number, number];
  names: { name: string; hue?: number; s?: number; l?: number }[];
}

function hueFamily(
  name: string,
  hue: number,
  note: string,
  ranges: RangeSpec[]
): ColorNode {
  return branch(
    name,
    note,
    ranges.map((range) => {
      const kids = range.names.map((n) =>
        leaf(
          n.name,
          hslToHex({
            h: n.hue ?? hue,
            s: clamp(n.s ?? (range.s[0] + range.s[1]) / 2, 0, 100),
            l: clamp(n.l ?? (range.l[0] + range.l[1]) / 2, 0, 100),
          })
        )
      );
      // Plus a generated ladder so every range has real depth, not only the
      // handful of names that happen to be famous. The ladder runs a little
      // past the range's own lightness window in both directions, otherwise a
      // label like "palest" and a label like "darkest" come out looking like
      // the same color and the names stop being true.
      const ladder = ramp(
        hue,
        (range.s[0] + range.s[1]) / 2,
        clamp(range.l[0] - 11, 4, 96),
        clamp(range.l[1] + 11, 4, 96),
        5,
        (t) => `${range.name} ${["lightest", "light", "mid", "deep", "deepest"][t < 0.21 ? 0 : t < 0.41 ? 1 : t < 0.61 ? 2 : t < 0.81 ? 3 : 4]}`
      );
      return branch(range.name, range.note, [...kids, ...ladder]);
    }),
    hslToHex({ h: hue, s: 65, l: 50 })
  );
}

export const COLOR_FAMILIES: ColorNode[] = [
  hueFamily("Red", 358, "Warm and loud at full strength, refined and serious when darkened. The most culturally loaded color there is.", [
    {
      name: "Vivid reds",
      note: "Heads turn. Best used in small doses.",
      s: [80, 98],
      l: [45, 58],
      names: [
        { name: "Scarlet", hue: 6, s: 92, l: 50 },
        { name: "Vermilion", hue: 9, s: 88, l: 51 },
        { name: "Cherry", hue: 352, s: 90, l: 48 },
        { name: "Crimson", hue: 348, s: 88, l: 44 },
        { name: "Candy red", hue: 355, s: 85, l: 55 },
        { name: "Fire engine", hue: 0, s: 95, l: 47 },
      ],
    },
    {
      name: "Deep reds",
      note: "Confident without shouting. Wine, leather, velvet.",
      s: [55, 80],
      l: [24, 38],
      names: [
        { name: "Maroon", hue: 0, s: 72, l: 28 },
        { name: "Burgundy", hue: 345, s: 64, l: 27 },
        { name: "Oxblood", hue: 352, s: 58, l: 22 },
        { name: "Garnet", hue: 350, s: 68, l: 32 },
        { name: "Merlot", hue: 340, s: 60, l: 30 },
        { name: "Wine", hue: 338, s: 62, l: 26 },
      ],
    },
    {
      name: "Soft reds",
      note: "Gentle enough for large areas and backgrounds.",
      s: [32, 55],
      l: [62, 78],
      names: [
        { name: "Salmon", hue: 6, s: 65, l: 70 },
        { name: "Coral", hue: 16, s: 70, l: 66 },
        { name: "Rose pink", hue: 350, s: 55, l: 74 },
        { name: "Blush", hue: 356, s: 48, l: 79 },
        { name: "Dusty rose", hue: 348, s: 32, l: 66 },
        { name: "Watermelon", hue: 358, s: 62, l: 67 },
      ],
    },
    {
      name: "Dark reds",
      note: "Nearly black, but still visibly red. Good for depth and weight.",
      s: [38, 60],
      l: [10, 20],
      names: [
        { name: "Black cherry", hue: 350, s: 55, l: 14 },
        { name: "Mahogany", hue: 4, s: 52, l: 18 },
        { name: "Bordeaux", hue: 342, s: 48, l: 16 },
        { name: "Blood red", hue: 356, s: 60, l: 20 },
        { name: "Espresso red", hue: 8, s: 40, l: 13 },
      ],
    },
    {
      name: "Muted and brick",
      note: "Red pulled toward earth. Reads vintage or industrial.",
      s: [28, 50],
      l: [35, 50],
      names: [
        { name: "Brick", hue: 8, s: 55, l: 42 },
        { name: "Terracotta red", hue: 14, s: 48, l: 47 },
        { name: "Rust", hue: 18, s: 68, l: 38 },
        { name: "Clay red", hue: 12, s: 38, l: 44 },
        { name: "Dried rose", hue: 4, s: 30, l: 42 },
      ],
    },
  ]),

  hueFamily("Orange", 26, "Sits between red's urgency and yellow's optimism. Reads warm, informal and appetising.", [
    {
      name: "Vivid oranges",
      note: "Bright, confident and hard to ignore.",
      s: [85, 100],
      l: [48, 58],
      names: [
        { name: "Orange", hue: 28, s: 100, l: 50 },
        { name: "Tangerine", hue: 32, s: 96, l: 53 },
        { name: "Pumpkin", hue: 22, s: 92, l: 50 },
        { name: "Flame", hue: 18, s: 94, l: 55 },
        { name: "Carrot", hue: 25, s: 90, l: 51 },
      ],
    },
    {
      name: "Amber and gold-orange",
      note: "Warmer and richer. Honey, brass, autumn leaves.",
      s: [75, 95],
      l: [50, 62],
      names: [
        { name: "Amber", hue: 42, s: 96, l: 55 },
        { name: "Marigold", hue: 38, s: 84, l: 54 },
        { name: "Honey", hue: 35, s: 78, l: 52 },
        { name: "Ochre", hue: 40, s: 70, l: 50 },
      ],
    },
    {
      name: "Earth oranges",
      note: "Fired clay territory. Warm, natural and grounded.",
      s: [45, 72],
      l: [36, 52],
      names: [
        { name: "Terracotta", hue: 16, s: 62, l: 48 },
        { name: "Burnt sienna", hue: 20, s: 66, l: 40 },
        { name: "Copper", hue: 24, s: 55, l: 45 },
        { name: "Bronze", hue: 28, s: 52, l: 48 },
        { name: "Raw umber", hue: 30, s: 45, l: 38 },
      ],
    },
    {
      name: "Soft oranges",
      note: "Peach and apricot. Light enough to cover whole screens.",
      s: [45, 70],
      l: [72, 86],
      names: [
        { name: "Peach", hue: 28, s: 68, l: 80 },
        { name: "Apricot", hue: 30, s: 60, l: 78 },
        { name: "Melon", hue: 22, s: 62, l: 76 },
        { name: "Cantaloupe", hue: 34, s: 58, l: 74 },
        { name: "Peach puff", hue: 26, s: 72, l: 88 },
      ],
    },
    {
      name: "Deep oranges",
      note: "Burnt and woody. Great for accents that need weight.",
      s: [55, 80],
      l: [22, 34],
      names: [
        { name: "Burnt orange", hue: 24, s: 85, l: 30 },
        { name: "Chestnut", hue: 20, s: 60, l: 30 },
        { name: "Cinnamon", hue: 22, s: 65, l: 34 },
        { name: "Wood", hue: 28, s: 50, l: 28 },
      ],
    },
  ]),

  hueFamily("Yellow", 50, "The brightest color at any given saturation, which makes it hard to use on light backgrounds.", [
    {
      name: "Pure yellows",
      note: "Full brightness. Almost always needs a dark outline to be readable.",
      s: [92, 100],
      l: [50, 60],
      names: [
        { name: "Yellow", hue: 56, s: 100, l: 52 },
        { name: "Canary", hue: 58, s: 98, l: 54 },
        { name: "Lemon", hue: 55, s: 96, l: 58 },
        { name: "Sunflower", hue: 48, s: 95, l: 52 },
      ],
    },
    {
      name: "Gold and brass",
      note: "Yellow with the edge taken off. Wealth, harvest, warmth.",
      s: [78, 95],
      l: [45, 58],
      names: [
        { name: "Gold", hue: 46, s: 92, l: 50 },
        { name: "Brass", hue: 42, s: 70, l: 50 },
        { name: "Old gold", hue: 44, s: 60, l: 46 },
        { name: "Saffron", hue: 40, s: 88, l: 52 },
      ],
    },
    {
      name: "Pale yellows",
      note: "Butter and cream. Soft enough for backgrounds.",
      s: [40, 75],
      l: [80, 94],
      names: [
        { name: "Butter", hue: 55, s: 88, l: 82 },
        { name: "Cream", hue: 52, s: 60, l: 90 },
        { name: "Vanilla", hue: 46, s: 48, l: 82 },
        { name: "Banana", hue: 54, s: 70, l: 78 },
        { name: "Ivory", hue: 48, s: 32, l: 94 },
      ],
    },
    {
      name: "Green yellows",
      note: "Where yellow starts turning toward lime.",
      s: [60, 90],
      l: [45, 60],
      names: [
        { name: "Citron", hue: 62, s: 72, l: 52 },
        { name: "Chartreuse yellow", hue: 68, s: 85, l: 54 },
        { name: "Mustard", hue: 48, s: 78, l: 44 },
        { name: "Olive yellow", hue: 58, s: 50, l: 42 },
      ],
    },
    {
      name: "Mustard and khaki",
      note: "Yellow dulled down. Reads practical and military.",
      s: [30, 62],
      l: [38, 58],
      names: [
        { name: "Mustard", hue: 48, s: 76, l: 44 },
        { name: "Khaki", hue: 46, s: 34, l: 58 },
        { name: "Ochre yellow", hue: 44, s: 58, l: 48 },
        { name: "Drab", hue: 52, s: 28, l: 42 },
      ],
    },
  ]),

  hueFamily("Green", 132, "The easiest color to live with. Reads natural, safe and calm at almost any value.", [
    {
      name: "Vivid greens",
      note: "Fresh and energetic. A little goes a long way.",
      s: [75, 95],
      l: [42, 56],
      names: [
        { name: "Green", hue: 132, s: 88, l: 42 },
        { name: "Kelly green", hue: 120, s: 82, l: 44 },
        { name: "Emerald", hue: 150, s: 72, l: 48 },
        { name: "Grass", hue: 108, s: 78, l: 46 },
        { name: "Verdant", hue: 138, s: 70, l: 44 },
      ],
    },
    {
      name: "Deep greens",
      note: "Forest, pine, evergreens. Quiet and dependable.",
      s: [45, 72],
      l: [20, 34],
      names: [
        { name: "Forest green", hue: 130, s: 58, l: 28 },
        { name: "Pine", hue: 152, s: 60, l: 22 },
        { name: "Hunter green", hue: 140, s: 52, l: 24 },
        { name: "Evergreen", hue: 146, s: 56, l: 26 },
        { name: "Deep moss", hue: 96, s: 44, l: 26 },
      ],
    },
    {
      name: "Soft greens",
      note: "Sage, mint and seafoam. Calm enough to use everywhere.",
      s: [30, 62],
      l: [62, 84],
      names: [
        { name: "Mint", hue: 152, s: 62, l: 78 },
        { name: "Seafoam", hue: 158, s: 58, l: 72 },
        { name: "Sage", hue: 100, s: 24, l: 66 },
        { name: "Pistachio", hue: 86, s: 48, l: 70 },
        { name: "Pale green", hue: 120, s: 50, l: 84 },
      ],
    },
    {
      name: "Yellow greens",
      note: "The spring-green end of the family.",
      s: [65, 92],
      l: [45, 62],
      names: [
        { name: "Lime", hue: 88, s: 92, l: 52 },
        { name: "Apple green", hue: 82, s: 78, l: 46 },
        { name: "Chartreuse", hue: 76, s: 95, l: 55 },
        { name: "Spring green", hue: 96, s: 72, l: 52 },
      ],
    },
    {
      name: "Muted greens",
      note: "Green pulled toward grey. Reads vintage, botanical or institutional.",
      s: [18, 40],
      l: [38, 56],
      names: [
        { name: "Olive", hue: 66, s: 40, l: 34 },
        { name: "Moss", hue: 78, s: 30, l: 44 },
        { name: "Eucalyptus", hue: 158, s: 22, l: 52 },
        { name: "Fern", hue: 104, s: 34, l: 40 },
        { name: "Drab green", hue: 90, s: 20, l: 46 },
      ],
    },
  ]),

  hueFamily("Teal", 178, "Green and blue on speaking terms. Reads clean, technical and slightly clinical.", [
    {
      name: "Vivid teals",
      note: "Bright and clear. Strong as a single accent.",
      s: [78, 100],
      l: [42, 56],
      names: [
        { name: "Teal", hue: 178, s: 92, l: 42 },
        { name: "Turquoise", hue: 174, s: 88, l: 50 },
        { name: "Aqua", hue: 184, s: 90, l: 52 },
        { name: "Cyan", hue: 180, s: 100, l: 50 },
        { name: "Bright teal", hue: 172, s: 85, l: 46 },
      ],
    },
    {
      name: "Deep teals",
      note: "Serious and steady. Good for structure rather than emphasis.",
      s: [50, 78],
      l: [18, 34],
      names: [
        { name: "Pine teal", hue: 176, s: 70, l: 22 },
        { name: "Petrol", hue: 190, s: 62, l: 28 },
        { name: "Deep sea", hue: 186, s: 66, l: 24 },
        { name: "Dark teal", hue: 180, s: 72, l: 20 },
      ],
    },
    {
      name: "Soft teals",
      note: "Aquamarine and robin egg. Light and airy.",
      s: [38, 70],
      l: [68, 86],
      names: [
        { name: "Aquamarine", hue: 166, s: 70, l: 78 },
        { name: "Robin egg", hue: 180, s: 62, l: 72 },
        { name: "Ice", hue: 186, s: 48, l: 88 },
        { name: "Pale teal", hue: 174, s: 44, l: 80 },
      ],
    },
    {
      name: "Blue teals",
      note: "The handover point between teal and blue.",
      s: [55, 85],
      l: [40, 55],
      names: [
        { name: "Cerulean teal", hue: 196, s: 72, l: 48 },
        { name: "Steel teal", hue: 192, s: 42, l: 46 },
        { name: "Cyan blue", hue: 190, s: 82, l: 48 },
      ],
    },
  ]),

  hueFamily("Blue", 222, "The most trusted color in the world, and for good reason. Almost impossible to make offensive.", [
    {
      name: "Vivid blues",
      note: "Clear and confident. The default for links and primary actions.",
      s: [80, 100],
      l: [44, 56],
      names: [
        { name: "Blue", hue: 222, s: 95, l: 50 },
        { name: "Azure", hue: 210, s: 95, l: 50 },
        { name: "Royal blue", hue: 226, s: 82, l: 52 },
        { name: "Cobalt", hue: 220, s: 100, l: 36 },
        { name: "Electric blue", hue: 205, s: 100, l: 58 },
      ],
    },
    {
      name: "Deep blues",
      note: "Navy through midnight. Stable, formal, endless.",
      s: [65, 92],
      l: [16, 32],
      names: [
        { name: "Navy", hue: 240, s: 100, l: 25 },
        { name: "Midnight blue", hue: 244, s: 78, l: 20 },
        { name: "Prussian blue", hue: 208, s: 82, l: 22 },
        { name: "Indigo", hue: 250, s: 78, l: 30 },
        { name: "Sapphire", hue: 226, s: 88, l: 30 },
      ],
    },
    {
      name: "Soft blues",
      note: "Sky and powder. The safest large-area blues.",
      s: [38, 68],
      l: [68, 88],
      names: [
        { name: "Sky blue", hue: 202, s: 68, l: 74 },
        { name: "Baby blue", hue: 206, s: 62, l: 78 },
        { name: "Powder blue", hue: 196, s: 48, l: 82 },
        { name: "Periwinkle", hue: 236, s: 62, l: 84 },
        { name: "Ice blue", hue: 198, s: 55, l: 90 },
      ],
    },
    {
      name: "Grey blues",
      note: "Denim and steel. Relaxed, workwear-leaning.",
      s: [20, 48],
      l: [38, 56],
      names: [
        { name: "Steel blue", hue: 210, s: 42, l: 50 },
        { name: "Denim", hue: 214, s: 55, l: 42 },
        { name: "Slate blue", hue: 220, s: 30, l: 46 },
        { name: "Dusty blue", hue: 208, s: 26, l: 58 },
      ],
    },
    {
      name: "Dark blues",
      note: "Nearly black. Excellent as a canvas instead of pure black.",
      s: [40, 75],
      l: [10, 20],
      names: [
        { name: "Ink", hue: 220, s: 55, l: 14 },
        { name: "Oxford", hue: 228, s: 62, l: 17 },
        { name: "Almost black blue", hue: 222, s: 48, l: 11 },
        { name: "Deep navy", hue: 236, s: 70, l: 13 },
      ],
    },
  ]),

  hueFamily("Purple", 278, "The rarest color in nature, which is a large part of why it reads as special.", [
    {
      name: "Vivid purples",
      note: "Bold and creative. Reads artistic rather than corporate.",
      s: [78, 100],
      l: [46, 58],
      names: [
        { name: "Purple", hue: 282, s: 92, l: 50 },
        { name: "Violet", hue: 272, s: 95, l: 54 },
        { name: "Grape", hue: 280, s: 88, l: 44 },
        { name: "Amethyst", hue: 274, s: 68, l: 58 },
        { name: "Electric purple", hue: 288, s: 100, l: 56 },
      ],
    },
    {
      name: "Deep purples",
      note: "Eggplant and aubergine. Rich and a little dramatic.",
      s: [45, 78],
      l: [18, 34],
      names: [
        { name: "Eggplant", hue: 288, s: 55, l: 24 },
        { name: "Plum", hue: 300, s: 52, l: 28 },
        { name: "Aubergine", hue: 292, s: 58, l: 20 },
        { name: "Deep violet", hue: 276, s: 72, l: 24 },
        { name: "Concord", hue: 284, s: 62, l: 26 },
      ],
    },
    {
      name: "Soft purples",
      note: "Lavender and lilac. Quiet, calming, slightly nostalgic.",
      s: [30, 62],
      l: [72, 88],
      names: [
        { name: "Lavender", hue: 268, s: 62, l: 78 },
        { name: "Lilac", hue: 274, s: 48, l: 80 },
        { name: "Mauve", hue: 292, s: 40, l: 76 },
        { name: "Wisteria", hue: 280, s: 52, l: 74 },
        { name: "Pale violet", hue: 276, s: 58, l: 86 },
      ],
    },
    {
      name: "Blue purples",
      note: "The indigo end, where purple is still half blue.",
      s: [55, 85],
      l: [35, 52],
      names: [
        { name: "Indigo purple", hue: 262, s: 78, l: 40 },
        { name: "Iris", hue: 256, s: 68, l: 50 },
        { name: "Blue violet", hue: 258, s: 92, l: 48 },
      ],
    },
    {
      name: "Muted purples",
      note: "Dusty and dusky. Reads vintage or melancholic.",
      s: [18, 42],
      l: [40, 58],
      names: [
        { name: "Dusty purple", hue: 284, s: 24, l: 52 },
        { name: "Mulled wine", hue: 320, s: 30, l: 34 },
        { name: "Heather", hue: 288, s: 20, l: 58 },
      ],
    },
  ]),

  hueFamily("Pink", 336, "Magenta through blush. Ranges from loud and synthetic to soft and warm.", [
    {
      name: "Vivid pinks",
      note: "Magenta and fuchsia. Deliberately artificial.",
      s: [85, 100],
      l: [48, 60],
      names: [
        { name: "Magenta", hue: 302, s: 100, l: 50 },
        { name: "Fuchsia", hue: 314, s: 100, l: 52 },
        { name: "Hot pink", hue: 330, s: 95, l: 58 },
        { name: "Rose red", hue: 342, s: 90, l: 48 },
        { name: "Cerise", hue: 340, s: 88, l: 50 },
      ],
    },
    {
      name: "Soft pinks",
      note: "Baby pink and blush. Light, warm and gentle.",
      s: [40, 72],
      l: [74, 90],
      names: [
        { name: "Pink", hue: 350, s: 72, l: 84 },
        { name: "Baby pink", hue: 348, s: 80, l: 88 },
        { name: "Blush pink", hue: 356, s: 62, l: 82 },
        { name: "Cotton candy", hue: 336, s: 78, l: 86 },
        { name: "Rose quartz", hue: 344, s: 50, l: 80 },
      ],
    },
    {
      name: "Deep pinks",
      note: "Raspberry and raspberry jam. Sweet but heavy.",
      s: [55, 85],
      l: [28, 42],
      names: [
        { name: "Raspberry", hue: 338, s: 80, l: 38 },
        { name: "Cranberry", hue: 348, s: 74, l: 32 },
        { name: "Boysenberry", hue: 330, s: 66, l: 30 },
        { name: "Mulberry", hue: 322, s: 60, l: 34 },
      ],
    },
    {
      name: "Coral pinks",
      note: "Where pink turns warm and orange-leaning.",
      s: [62, 88],
      l: [58, 72],
      names: [
        { name: "Coral pink", hue: 8, s: 78, l: 68 },
        { name: "Salmon pink", hue: 4, s: 72, l: 70 },
        { name: "Flamingo", hue: 348, s: 82, l: 66 },
      ],
    },
    {
      name: "Muted pinks",
      note: "Dusty and sun-faded.",
      s: [18, 44],
      l: [50, 68],
      names: [
        { name: "Dusty pink", hue: 350, s: 30, l: 62 },
        { name: "Old rose", hue: 356, s: 34, l: 56 },
        { name: "Mauve pink", hue: 320, s: 28, l: 60 },
      ],
    },
  ]),

  hueFamily("Brown", 26, "Dark, low-saturation orange. The most common color in the physical world.", [
    {
      name: "Light browns and tans",
      note: "Sand, tan and caramel. Warm and undemanding.",
      s: [28, 52],
      l: [58, 78],
      names: [
        { name: "Tan", hue: 34, s: 42, l: 64 },
        { name: "Sand", hue: 40, s: 48, l: 72 },
        { name: "Caramel", hue: 38, s: 58, l: 54 },
        { name: "Beige", hue: 44, s: 32, l: 82 },
        { name: "Bone", hue: 40, s: 26, l: 86 },
      ],
    },
    {
      name: "Mid browns",
      note: "Coffee, chocolate and leather.",
      s: [28, 55],
      l: [30, 48],
      names: [
        { name: "Chocolate", hue: 26, s: 52, l: 32 },
        { name: "Coffee", hue: 24, s: 36, l: 34 },
        { name: "Saddle brown", hue: 28, s: 58, l: 36 },
        { name: "Sienna", hue: 22, s: 50, l: 40 },
        { name: "Chestnut brown", hue: 20, s: 48, l: 38 },
      ],
    },
    {
      name: "Dark browns",
      note: "Walnut, umber and espresso. Nearly black.",
      s: [22, 48],
      l: [12, 26],
      names: [
        { name: "Walnut", hue: 24, s: 32, l: 24 },
        { name: "Espresso", hue: 22, s: 38, l: 15 },
        { name: "Umber", hue: 30, s: 42, l: 20 },
        { name: "Cocoa", hue: 18, s: 36, l: 22 },
        { name: "Dark oak", hue: 26, s: 44, l: 18 },
      ],
    },
    {
      name: "Warm greys",
      note: "Brown with almost no saturation left.",
      s: [8, 22],
      l: [42, 66],
      names: [
        { name: "Taupe", hue: 30, s: 12, l: 54 },
        { name: "Greige", hue: 40, s: 12, l: 66 },
        { name: "Mocha", hue: 24, s: 16, l: 50 },
        { name: "Stone", hue: 36, s: 10, l: 58 },
        { name: "Linen", hue: 42, s: 14, l: 78 },
      ],
    },
  ]),

  {
    id: nextId(),
    name: "Neutral",
    hex: "#808080",
    note: "Black, white and everything between. The load-bearing walls of any interface.",
    children: [
      {
        id: nextId(),
        name: "Pure greys",
        hex: "#808080",
        note: "No hue at all. The default neutral ladder.",
        children: ramp(0, 0, 5, 97, 12, (t, l) => {
          const names = ["Near black", "Charcoal", "Gunmetal", "Graphite", "Slate", "Grey 40", "Grey", "Silver", "Grey 70", "Cloud", "Off white", "White"];
          return names[Math.round(t * 11)] || `Grey ${Math.round(l)}`;
        }),
      },
      {
        id: nextId(),
        name: "Cool greys",
        hex: "#7C8494",
        note: "Blue-leaning greys. Read clean, technical and slightly distant.",
        children: ramp(220, 12, 6, 96, 10, (t, l) => {
          const names = ["Ink grey", "Steel grey", "Slate grey", "Blue grey", "Cool grey 50", "Cool grey", "Cool grey 70", "Mist", "Fog", "Ice"];
          return names[Math.round(t * 9)] || `Cool grey ${Math.round(l)}`;
        }),
      },
      {
        id: nextId(),
        name: "Warm greys",
        hex: "#8A847C",
        note: "Warm-leaning greys. Read softer, more paper-like.",
        children: ramp(34, 12, 8, 96, 10, (t, l) => {
          const names = ["Espresso grey", "Bark", "Warm grey 30", "Warm grey 40", "Warm grey 50", "Warm grey", "Warm grey 70", "Linen grey", "Pearl", "Chalk"];
          return names[Math.round(t * 9)] || `Warm grey ${Math.round(l)}`;
        }),
      },
      {
        id: nextId(),
        name: "Blacks",
        hex: "#0B0B0D",
        note: "There is no single black. Which one you pick changes the whole feel.",
        children: [
          leaf("Pure black", "#000000", "Maximum contrast. Can look harsh on screens."),
          leaf("Near black", "#0B0B0F", "The usual choice for dark interfaces."),
          leaf("Blue black", "#0A1020", "Cool, like ink or deep water."),
          leaf("Warm black", "#140F0C", "Brown-leaning. Feels softer and older."),
          leaf("Green black", "#0B110E", "A whisper of green."),
          leaf("Charcoal", "#212121", "Black with air in it. Easier on the eyes."),
          leaf("Soft black", "#1A1A1E", "The gentlest option that still reads as black."),
        ],
      },
      {
        id: nextId(),
        name: "Whites",
        hex: "#FAFAFA",
        note: "Whites and near-whites. Warm ones feel like paper, cool ones feel like screens.",
        children: [
          leaf("Pure white", "#FFFFFF", "Blinding on screens, standard on paper."),
          leaf("Off white", "#FAFAF7", "A touch of warmth. Comfortable to read on."),
          leaf("Warm white", "#FBF6EE", "Paper-like. Pairs well with earth tones."),
          leaf("Cool white", "#F6F8FB", "Screen-like. Pairs well with blues."),
          leaf("Bone", "#F4F0E6", "An aged, creamy white."),
          leaf("Ivory", "#FFFFF0", "A very slight yellow cast."),
          leaf("Snow", "#FBFBFD", "Almost white, with the faintest cool cast."),
          leaf("Paper", "#F5F2EA", "Fiber and texture, in color form."),
        ],
      },
    ],
  },
];

/* --------------------------------------------------------------------------
   The top of the tree.

   Three worlds, because the first question anyone actually asks is not "which
   red" but "do I want this to feel warm, cool, or neutral". Warm colors
   advance, cool ones recede, and neutrals hold the other two up.
   -------------------------------------------------------------------------- */

function familyNamed(name: string): ColorNode {
  const hit = COLOR_FAMILIES.find((f) => f.name === name);
  if (!hit) throw new Error(`Missing color family: ${name}`);
  return hit;
}

export const COLOR_WORLDS: ColorNode[] = [
  branch(
    "Warm",
    "Reds, oranges and yellows. These advance toward the viewer, so the same size area reads as louder here than anywhere else.",
    [familyNamed("Red"), familyNamed("Orange"), familyNamed("Yellow")]
  ),
  branch(
    "Cool",
    "Greens through pinks. These recede, which is exactly why they work for calm, for depth, and for anything that has to sit behind something else.",
    [familyNamed("Green"), familyNamed("Teal"), familyNamed("Blue"), familyNamed("Purple"), familyNamed("Pink")]
  ),
  branch(
    "Earth and neutral",
    "Browns, greys, black and white. Rarely the main event, almost always the reason the main event works.",
    [familyNamed("Brown"), familyNamed("Neutral")]
  ),
];

/** The single root of the explorer tree. */
export const COLOR_ROOT: ColorNode[] = COLOR_WORLDS;

/** Finds a node anywhere in the tree by id. */
export function findNode(id: string, nodes: ColorNode[] = COLOR_ROOT): ColorNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const hit = findNode(id, node.children);
      if (hit) return hit;
    }
  }
  return null;
}

/** The chain of ancestors for a node, root first, for breadcrumbs. */
export function pathTo(id: string, nodes: ColorNode[] = COLOR_ROOT): ColorNode[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    if (node.children) {
      const deeper = pathTo(id, node.children);
      if (deeper.length) return [node, ...deeper];
    }
  }
  return [];
}

/** Total named colors in the whole tree, used in the screen's intro copy. */
export function totalColorCount(nodes: ColorNode[] = COLOR_ROOT): number {
  return nodes.reduce((sum, n) => sum + (n.children ? totalColorCount(n.children) : 1), 0);
}

/** Hue for a node's representative color, used to sort and label branches. */
export function nodeHue(node: ColorNode): number {
  return hexToHsl(node.hex).h;
}

export const _internalUid = uid;
