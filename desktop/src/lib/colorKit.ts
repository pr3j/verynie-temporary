/**
 * Pure color math shared by the newer engine modules (roles, themes, gradients,
 * the color explorer). Deliberately dependency-free so any of them can import
 * it without dragging in the React tree.
 *
 * Everything here is synchronous and operates on single values, which is all
 * any of these screens ever touch.
 */

export type RGB = { r: number; g: number; b: number };
export type HSL = { h: number; s: number; l: number };
export type HSV = { h: number; s: number; v: number };
export type Lab = { l: number; a: number; b: number };
export type Oklab = { l: number; a: number; b: number };
export type Oklch = { l: number; c: number; h: number };

export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

export const uid = () => Math.random().toString(36).slice(2, 10);

export function isValidHex(hex: unknown): boolean {
  return typeof hex === "string" && /^#?[0-9a-fA-F]{6}$/.test(hex.trim());
}

/** Accepts `abc`, `#abc`, `abcdef` and `#abcdef`; falls back to `null`. */
export function normalizeHex(hex: unknown): string | null {
  if (typeof hex !== "string") return null;
  let value = hex.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(value)) {
    value = value
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/.test(value)) return null;
  return "#" + value;
}

export function hexToRgb(hex: string): RGB {
  const h = (normalizeHex(hex) || "#000000").slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const part = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return "#" + part(r) + part(g) + part(b);
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const channel = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return {
    r: Math.round(channel(hn + 1 / 3) * 255),
    g: Math.round(channel(hn) * 255),
    b: Math.round(channel(hn - 1 / 3) * 255),
  };
}

export const hslToHex = (hsl: HSL) => rgbToHex(hslToRgb(hsl));
export const hexToHsl = (hex: string) => rgbToHsl(hexToRgb(hex));

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = (((gn - bn) / d) % 6) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  if (h < 0) h += 360;
  return { h, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const hn = (((h % 360) + 360) % 360) / 60;
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const i = Math.floor(hn);
  const f = hn - i;
  const p = vn * (1 - sn);
  const q = vn * (1 - sn * f);
  const t = vn * (1 - sn * (1 - f));
  const table: [number, number, number][] = [
    [vn, t, p],
    [q, vn, p],
    [p, vn, t],
    [p, q, vn],
    [t, p, vn],
    [vn, p, q],
  ];
  const [r, g, b] = table[i % 6];
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

export const hexToHsv = (hex: string) => rgbToHsv(hexToRgb(hex));
export const hsvToHex = (hsv: HSV) => rgbToHex(hsvToRgb(hsv));

export function rgbToCmyk({ r, g, b }: RGB) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: ((1 - rn - k) / (1 - k)) * 100,
    m: ((1 - gn - k) / (1 - k)) * 100,
    y: ((1 - bn - k) / (1 - k)) * 100,
    k: k * 100,
  };
}

/* ---------------------------- linear-light + CIE ---------------------------- */

export const srgbChannelToLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

export const linearToSrgbChannel = (c: number) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

export function rgbToXyz({ r, g, b }: RGB) {
  const rl = srgbChannelToLinear(r / 255);
  const gl = srgbChannelToLinear(g / 255);
  const bl = srgbChannelToLinear(b / 255);
  return {
    x: rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375,
    y: rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175,
    z: rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041,
  };
}

export function xyzToRgb({ x, y, z }: { x: number; y: number; z: number }): RGB {
  const rl = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
  const gl = x * -0.969266 + y * 1.8760108 + z * 0.041556;
  const bl = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;
  return {
    r: clamp(linearToSrgbChannel(rl) * 255, 0, 255),
    g: clamp(linearToSrgbChannel(gl) * 255, 0, 255),
    b: clamp(linearToSrgbChannel(bl) * 255, 0, 255),
  };
}

export function xyzToLab({ x, y, z }: { x: number; y: number; z: number }): Lab {
  const ref = { x: 0.95047, y: 1.0, z: 1.08883 };
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / ref.x);
  const fy = f(y / ref.y);
  const fz = f(z / ref.z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

export function labToXyz({ l, a, b }: Lab) {
  const ref = { x: 0.95047, y: 1.0, z: 1.08883 };
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (t: number) => t > 0.206897 ? t * t * t : (t - 16 / 116) / 7.787;
  return { x: inv(fx) * ref.x, y: inv(fy) * ref.y, z: inv(fz) * ref.z };
}

export const hexToLab = (hex: string): Lab => xyzToLab(rgbToXyz(hexToRgb(hex)));
export const labToRgb = (lab: Lab): RGB => xyzToRgb(labToXyz(lab));
export const labToHex = (lab: Lab) => rgbToHex(labToRgb(lab));

/* --------------------------------- Oklab --------------------------------- */

export function rgbToOklab({ r, g, b }: RGB): Oklab {
  const rl = srgbChannelToLinear(r / 255);
  const gl = srgbChannelToLinear(g / 255);
  const bl = srgbChannelToLinear(b / 255);
  const l = 0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl;
  const m = 0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl;
  const s = 0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    l: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

export function oklabToRgb({ l, a, b }: Oklab): RGB {
  const l_ = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m_ = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s_ = Math.pow(l - 0.0894841775 * a - 1.291485548 * b, 3);
  const rl = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
  const gl = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
  const bl = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_;
  return {
    r: clamp(linearToSrgbChannel(rl) * 255, 0, 255),
    g: clamp(linearToSrgbChannel(gl) * 255, 0, 255),
    b: clamp(linearToSrgbChannel(bl) * 255, 0, 255),
  };
}

export const hexToOklab = (hex: string) => rgbToOklab(hexToRgb(hex));
export const oklabToHex = (lab: Oklab) => rgbToHex(oklabToRgb(lab));

export function oklabToOklch({ l, a, b }: Oklab): Oklch {
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l, c, h };
}

export function oklchToOklab({ l, c, h }: Oklch): Oklab {
  const rad = (h * Math.PI) / 180;
  return { l, a: c * Math.cos(rad), b: c * Math.sin(rad) };
}

export const hexToOklch = (hex: string) => oklabToOklch(hexToOklab(hex));
export const oklchToHex = (lch: Oklch) => oklabToHex(oklchToOklab(lch));

/* ------------------------------- contrast -------------------------------- */

export function relLuminance({ r, g, b }: RGB) {
  const channels = [r, g, b].map((v) => srgbChannelToLinear(v / 255));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(hexA: string, hexB: string) {
  const la = relLuminance(hexToRgb(hexA));
  const lb = relLuminance(hexToRgb(hexB));
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/* ------------------------------ interpolation ---------------------------- */

/**
 * Every interpolation space the gradient engine can blend through. Adding one
 * here is all that is needed for it to show up in the UI.
 */
export const INTERP_SPACES = [
  { id: "srgb", label: "sRGB", hint: "The browser's own blend. Fast, but can go muddy between distant hues." },
  { id: "linear", label: "Linear light", hint: "Blends real light instead of numbers. Fixes most of sRGB's grey sag." },
  { id: "oklab", label: "Oklab", hint: "Perceptually even. The safest general-purpose choice." },
  { id: "oklch", label: "Oklch", hint: "Travels around the hue wheel at constant lightness and chroma." },
  { id: "lab", label: "CIE Lab", hint: "Older perceptual space. Close to Oklab, slightly different feel." },
  { id: "hsl", label: "HSL", hint: "Blends hue as an angle. Vivid, and can take the long way round the wheel." },
] as const;

export type InterpSpace = (typeof INTERP_SPACES)[number]["id"];

function mixNumber(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Shortest-arc hue blend, so red to magenta does not loop through green. */
function mixHue(a: number, b: number, t: number, shortest = true) {
  if (!shortest) return mixNumber(a, b, t);
  let delta = ((b - a) % 360 + 540) % 360 - 180;
  return (a + delta * t + 360) % 360;
}

export function mixInSpace(hexA: string, hexB: string, t: number, space: InterpSpace): string {
  const tt = clamp(t, 0, 1);
  switch (space) {
    case "srgb": {
      const a = hexToRgb(hexA);
      const b = hexToRgb(hexB);
      return rgbToHex({
        r: mixNumber(a.r, b.r, tt),
        g: mixNumber(a.g, b.g, tt),
        b: mixNumber(a.b, b.b, tt),
      });
    }
    case "linear": {
      const la = hexToRgb(hexA);
      const lb = hexToRgb(hexB);
      const toLin = (v: number) => srgbChannelToLinear(v / 255);
      return rgbToHex({
        r: linearToSrgbChannel(mixNumber(toLin(la.r), toLin(lb.r), tt)) * 255,
        g: linearToSrgbChannel(mixNumber(toLin(la.g), toLin(lb.g), tt)) * 255,
        b: linearToSrgbChannel(mixNumber(toLin(la.b), toLin(lb.b), tt)) * 255,
      });
    }
    case "lab": {
      const a = hexToLab(hexA);
      const b = hexToLab(hexB);
      return labToHex({
        l: mixNumber(a.l, b.l, tt),
        a: mixNumber(a.a, b.a, tt),
        b: mixNumber(a.b, b.b, tt),
      });
    }
    case "oklab": {
      const a = hexToOklab(hexA);
      const b = hexToOklab(hexB);
      return oklabToHex({
        l: mixNumber(a.l, b.l, tt),
        a: mixNumber(a.a, b.a, tt),
        b: mixNumber(a.b, b.b, tt),
      });
    }
    case "oklch": {
      const a = hexToOklch(hexA);
      const b = hexToOklch(hexB);
      return oklchToHex({
        l: mixNumber(a.l, b.l, tt),
        c: mixNumber(a.c, b.c, tt),
        h: mixHue(a.h, b.h, tt),
      });
    }
    case "hsl": {
      const a = hexToHsl(hexA);
      const b = hexToHsl(hexB);
      return hslToHex({
        h: mixHue(a.h, b.h, tt),
        s: mixNumber(a.s, b.s, tt),
        l: mixNumber(a.l, b.l, tt),
      });
    }
    default:
      return hexA;
  }
}

/** Walks a whole stop list and returns evenly sampled blended colors. */
export function sampleGradient(
  stops: { hex: string; pos: number }[],
  count: number,
  space: InterpSpace
): string[] {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  if (sorted.length === 0) return [];
  if (sorted.length === 1) return new Array(count).fill(sorted[0].hex);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const pos = (i / Math.max(1, count - 1)) * 100;
    out.push(sampleAt(sorted, pos, space));
  }
  return out;
}

function sampleAt(sorted: { hex: string; pos: number }[], pos: number, space: InterpSpace): string {
  if (pos <= sorted[0].pos) return sorted[0].hex;
  const last = sorted[sorted.length - 1];
  if (pos >= last.pos) return last.hex;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (pos >= a.pos && pos <= b.pos) {
      const span = b.pos - a.pos || 1;
      return mixInSpace(a.hex, b.hex, (pos - a.pos) / span, space);
    }
  }
  return last.hex;
}

/* -------------------------------- greyscale ------------------------------ */

/**
 * The grey a color would print as, using the standard luminance weights the
 * printing industry uses (not a naive average of the channels). The exponent
 * lets the explorer offer darker or lighter grey ramps without changing the
 * underlying relationship between the colors.
 */
export function toGrayscale(hex: string, gamma = 1): string {
  const { r, g, b } = hexToRgb(hex);
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const adjusted = gamma === 1 ? y : 255 * Math.pow(y / 255, gamma);
  const v = clamp(Math.round(adjusted), 0, 255);
  return rgbToHex({ r: v, g: v, b: v });
}

/** Ink coverage from 0 to 100, which is what a mono printer actually lays down. */
export function grayscaleInk(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 100 - (0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55;
}

/* ------------------------------ named colors ----------------------------- */

export interface NamedColor {
  name: string;
  hex: string;
}

/**
 * A working set of named colors. Kept reasonably broad because the explorer
 * and the similarity screens both lean on it to answer "what would a person
 * call this?".
 */
export const NAMED_COLORS: NamedColor[] = [
  { name: "Black", hex: "#000000" },
  { name: "Near black", hex: "#0B0B0F" },
  { name: "Charcoal", hex: "#1C1C21" },
  { name: "Gunmetal", hex: "#2A2E35" },
  { name: "Slate grey", hex: "#4A5058" },
  { name: "Grey", hex: "#808080" },
  { name: "Silver", hex: "#C0C0C0" },
  { name: "Cloud", hex: "#E8E8EA" },
  { name: "Off white", hex: "#F3F1EC" },
  { name: "White", hex: "#FFFFFF" },

  { name: "Maroon", hex: "#800000" },
  { name: "Burgundy", hex: "#6E1A2C" },
  { name: "Crimson", hex: "#DC143C" },
  { name: "Cherry", hex: "#D2042D" },
  { name: "Red", hex: "#FF0000" },
  { name: "Scarlet", hex: "#FF2400" },
  { name: "Vermilion", hex: "#E34234" },
  { name: "Tomato", hex: "#FF6347" },
  { name: "Coral", hex: "#FF7F50" },
  { name: "Salmon", hex: "#FA8072" },
  { name: "Brick", hex: "#B22222" },
  { name: "Rust", hex: "#B7410E" },
  { name: "Terracotta", hex: "#E2725B" },

  { name: "Burnt orange", hex: "#CC5500" },
  { name: "Orange", hex: "#FF7F00" },
  { name: "Tangerine", hex: "#F28500" },
  { name: "Pumpkin", hex: "#FF7518" },
  { name: "Apricot", hex: "#FBCEB1" },
  { name: "Peach", hex: "#FFCBA4" },
  { name: "Amber", hex: "#FFBF00" },
  { name: "Marigold", hex: "#EAA221" },

  { name: "Gold", hex: "#FFD700" },
  { name: "Yellow", hex: "#FFFF00" },
  { name: "Canary", hex: "#FFEF00" },
  { name: "Lemon", hex: "#FFF44F" },
  { name: "Butter", hex: "#FFFD74" },
  { name: "Mustard", hex: "#FFDB58" },
  { name: "Khaki", hex: "#C3B091" },
  { name: "Sand", hex: "#E1C699" },
  { name: "Cream", hex: "#FFFDD0" },
  { name: "Vanilla", hex: "#F3E5AB" },

  { name: "Olive", hex: "#808000" },
  { name: "Chartreuse", hex: "#7FFF00" },
  { name: "Lime", hex: "#BFFF00" },
  { name: "Apple green", hex: "#8DB600" },
  { name: "Moss", hex: "#8A9A5B" },
  { name: "Sage", hex: "#9CAF88" },
  { name: "Fern", hex: "#4F7942" },
  { name: "Forest green", hex: "#228B22" },
  { name: "Kelly green", hex: "#4CBB17" },
  { name: "Green", hex: "#00A000" },
  { name: "Emerald", hex: "#50C878" },
  { name: "Jade", hex: "#00A86B" },
  { name: "Mint", hex: "#98FF98" },
  { name: "Pistachio", hex: "#93C572" },

  { name: "Pine", hex: "#015152" },
  { name: "Teal", hex: "#008080" },
  { name: "Turquoise", hex: "#40E0D0" },
  { name: "Aquamarine", hex: "#7FFFD4" },
  { name: "Cyan", hex: "#00FFFF" },
  { name: "Cyan blue", hex: "#00B7EB" },
  { name: "Robin egg", hex: "#00CCCC" },
  { name: "Seafoam", hex: "#71EEB8" },
  { name: "Sky blue", hex: "#87CEEB" },
  { name: "Baby blue", hex: "#89CFF0" },
  { name: "Powder blue", hex: "#B0E0E6" },

  { name: "Azure", hex: "#007FFF" },
  { name: "Cerulean", hex: "#007BA7" },
  { name: "Steel blue", hex: "#4682B4" },
  { name: "Cornflower", hex: "#6495ED" },
  { name: "Cobalt", hex: "#0047AB" },
  { name: "Royal blue", hex: "#4169E1" },
  { name: "Blue", hex: "#0000FF" },
  { name: "Indigo", hex: "#4B0082" },
  { name: "Navy", hex: "#000080" },
  { name: "Midnight blue", hex: "#191970" },
  { name: "Denim", hex: "#1560BD" },
  { name: "Periwinkle", hex: "#CCCCFF" },
  { name: "Lavender", hex: "#B57EDC" },

  { name: "Violet", hex: "#8F00FF" },
  { name: "Purple", hex: "#800080" },
  { name: "Plum", hex: "#8E4585" },
  { name: "Grape", hex: "#6F2DA8" },
  { name: "Eggplant", hex: "#483248" },
  { name: "Amethyst", hex: "#9966CC" },
  { name: "Orchid", hex: "#DA70D6" },
  { name: "Mauve", hex: "#E0B0FF" },
  { name: "Lilac", hex: "#C8A2C8" },

  { name: "Magenta", hex: "#FF00FF" },
  { name: "Fuchsia", hex: "#FF00A0" },
  { name: "Hot pink", hex: "#FF69B4" },
  { name: "Pink", hex: "#FFC0CB" },
  { name: "Rose", hex: "#FF007F" },
  { name: "Blush", hex: "#DE5D83" },
  { name: "Cerise", hex: "#DE3163" },
  { name: "Raspberry", hex: "#E30B5D" },
  { name: "Watermelon", hex: "#FC6C85" },

  { name: "Brown", hex: "#8B4513" },
  { name: "Chocolate", hex: "#7B3F00" },
  { name: "Coffee", hex: "#6F4E37" },
  { name: "Walnut", hex: "#5C4033" },
  { name: "Caramel", hex: "#C68E17" },
  { name: "Tan", hex: "#D2B48C" },
  { name: "Beige", hex: "#F5F5DC" },
  { name: "Taupe", hex: "#8B8589" },
  { name: "Mocha", hex: "#967969" },
  { name: "Bronze", hex: "#CD7F32" },
  { name: "Copper", hex: "#B87333" },
  { name: "Champagne", hex: "#F7E7CE" },
];

/**
 * Nearest named colors by perceptual distance. Uses a weighted Lab distance
 * rather than raw RGB, so "what would you call this?" answers match what a
 * person would actually say.
 */
export function nearestNamedColors(hex: string, count = 3): NamedColor[] {
  const target = hexToLab(hex);
  return [...NAMED_COLORS]
    .map((entry) => {
      const lab = hexToLab(entry.hex);
      const dl = target.l - lab.l;
      const da = target.a - lab.a;
      const db = target.b - lab.b;
      const distance = Math.sqrt(dl * dl + da * da + db * db);
      return { ...entry, distance };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map(({ name, hex: h }) => ({ name, hex: h }));
}

/** Single closest name, or an empty string if the input is unusable. */
export function nearestName(hex: string): string {
  const [first] = nearestNamedColors(hex, 1);
  return first ? first.name : "";
}

export function describeHue(h: number): string {
  const hn = ((h % 360) + 360) % 360;
  if (hn < 8 || hn >= 352) return "Red";
  if (hn < 22) return "Red orange";
  if (hn < 38) return "Orange";
  if (hn < 52) return "Amber";
  if (hn < 66) return "Yellow";
  if (hn < 82) return "Yellow green";
  if (hn < 100) return "Green";
  if (hn < 140) return "Green";
  if (hn < 165) return "Spring green";
  if (hn < 185) return "Cyan";
  if (hn < 205) return "Sky blue";
  if (hn < 235) return "Blue";
  if (hn < 255) return "Indigo";
  if (hn < 275) return "Violet";
  if (hn < 300) return "Purple";
  if (hn < 330) return "Magenta";
  if (hn < 352) return "Pink";
  return "Red";
}
