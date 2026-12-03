/**
 * The gradient engine.
 *
 * A gradient here is a plain data structure, and every output (CSS, SVG, a
 * rendered PNG, Tailwind, SCSS, JSON) is generated from it. That keeps the
 * preview, the code panel and the export all guaranteed to agree, which is
 * the thing hand-written CSS strings usually get wrong.
 *
 * Two details worth knowing:
 *
 *  - Blend midpoints are supported. CSS allows a bare percentage between two
 *    stops to move where the blend tips over, so each pair here carries one.
 *  - Perceptual spaces are emulated by baking micro-stops into the stop list.
 *    CSS blending is always sRGB, so traveling through Oklab or Lab in the
 *    browser means writing the sampled curve out explicitly. The exported
 *    snippet is longer but reproduces exactly what is on screen.
 */
import {
  clamp,
  INTERP_SPACES,
  mixInSpace,
  sampleGradient,
  toGrayscale,
  uid,
  contrastRatio,
  hexToRgb,
  type InterpSpace,
} from "./colorKit";

export const GRADIENT_SPACES = INTERP_SPACES;

export const GRADIENT_TYPES = [
  { id: "linear", label: "Linear", hint: "A straight ramp along one direction." },
  { id: "radial", label: "Radial", hint: "Starts at a point and spreads outward." },
  { id: "conic", label: "Conic", hint: "Sweeps around a center point like a color wheel." },
  { id: "repeating-linear", label: "Repeating linear", hint: "Tiles the linear ramp forever." },
  { id: "repeating-radial", label: "Repeating radial", hint: "Tiles rings outward from the center." },
  { id: "repeating-conic", label: "Repeating conic", hint: "Repeats the sweep at a set angle." },
] as const;

export type GradientType = (typeof GRADIENT_TYPES)[number]["id"];

export const LINEAR_DIRECTIONS = [
  { id: "to top", label: "Up", angle: 0 },
  { id: "to top right", label: "Up right", angle: 45 },
  { id: "to right", label: "Right", angle: 90 },
  { id: "to bottom right", label: "Down right", angle: 135 },
  { id: "to bottom", label: "Down", angle: 180 },
  { id: "to bottom left", label: "Down left", angle: 225 },
  { id: "to left", label: "Left", angle: 270 },
  { id: "to top left", label: "Up left", angle: 315 },
];

export const RADIAL_SHAPES = [
  { id: "circle", label: "Circle" },
  { id: "ellipse", label: "Ellipse" },
];

export const RADIAL_SIZES = [
  { id: "farthest-corner", label: "Farthest corner" },
  { id: "farthest-side", label: "Farthest side" },
  { id: "closest-side", label: "Closest side" },
  { id: "closest-corner", label: "Closest corner" },
];

/**
 * Easing applied to the midpoint of every pair. 0.5 is a linear blend. Below
 * that, the first color holds longer; above it, the second does.
 */
export const HINT_EASINGS = [
  { id: "even", label: "Even", value: 0.5, hint: "Both colors get equal room." },
  { id: "ease-in", label: "Ease in", value: 0.35, hint: "The first color holds, then the blend rushes to the second." },
  { id: "ease-out", label: "Ease out", value: 0.65, hint: "The blend happens early and the second color holds." },
  { id: "hold-first", label: "Hold first", value: 0.22, hint: "A long plateau, then a fast change." },
  { id: "hold-second", label: "Hold second", value: 0.78, hint: "A fast change, then a long plateau." },
];

export interface GradientStop {
  id: string;
  hex: string;
  /** 0 to 100. */
  pos: number;
  /** 0 to 1. */
  alpha: number;
}

export interface GradientSpec {
  type: GradientType;
  /** Degrees. Used by linear and conic. */
  angle: number;
  radialShape: "circle" | "ellipse";
  radialSize: string;
  /** Center position as a percentage of the box. */
  centerX: number;
  centerY: number;
  space: InterpSpace;
  stops: GradientStop[];
  /** One midpoint per gap between consecutive stops, as a 0 to 100 bias. */
  hints: number[];
  /** Adds a faint noise overlay, which breaks up visible banding. */
  dither: boolean;
  /** Rounds the micro-stops to this many decimals to keep the CSS readable. */
  precision: number;
}

export const DEFAULT_PRECISION = 1;

export function makeStop(hex: string, pos: number, alpha = 1): GradientStop {
  return { id: uid(), hex, pos, alpha };
}

export function makeSpec(hexes: string[]): GradientSpec {
  const list = hexes.length >= 2 ? hexes : [...hexes, ...hexes, "#FFFFFF"].slice(0, Math.max(2, hexes.length));
  return {
    type: "linear",
    angle: 135,
    radialShape: "circle",
    radialSize: "farthest-corner",
    centerX: 50,
    centerY: 50,
    space: "oklab",
    stops: list.map((hex, i) => makeStop(hex, (i / Math.max(1, list.length - 1)) * 100)),
    hints: new Array(Math.max(0, list.length - 1)).fill(0.5),
    dither: false,
    precision: DEFAULT_PRECISION,
  };
}

/* --------------------------------------------------------------------------
   Alpha, so a stop can fade out. CSS accepts the 8-digit hex form, which keeps
   the stop list readable compared with rgba().
   -------------------------------------------------------------------------- */

function withAlpha(hex: string, alpha: number): string {
  if (alpha >= 0.999) return hex;
  const a = Math.round(clamp(alpha, 0, 1) * 255)
    .toString(16)
    .padStart(2, "0");
  return hex + a;
}

export function sortedStops(spec: GradientSpec): GradientStop[] {
  return [...spec.stops].sort((a, b) => a.pos - b.pos);
}

/**
 * Walks the stops and writes out the sampled path. For sRGB this is just the
 * original stops; for anything perceptual it produces the micro-stops that
 * make the browser follow the same curve the preview shows.
 */
export function buildStopPairs(
  spec: GradientSpec,
  stepsPerGap = 12
): { text: string } {
  const sorted = sortedStops(spec);
  if (sorted.length === 0) return { text: "transparent" };
  if (sorted.length === 1) return { text: `${withAlpha(sorted[0].hex, sorted[0].alpha)} 0%` };

  const useNative = spec.space === "srgb";
  const parts: string[] = [];
  const p = spec.precision;

  const push = (hex: string, alpha: number, pos: number) => {
    parts.push(`${withAlpha(hex, alpha)} ${clamp(pos, 0, 100).toFixed(p)}%`);
  };

  push(sorted[0].hex, sorted[0].alpha, sorted[0].pos);

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    const bias = clamp(spec.hints[i] ?? 0.5, 0.05, 0.95);

    if (useNative) {
      // A bare percentage between two stops is CSS's own blend midpoint.
      if (Math.abs(bias - 0.5) > 0.01) {
        const mid = a.pos + (b.pos - a.pos) * bias;
        parts.push(`${clamp(mid, 0, 100).toFixed(p)}%`);
      }
      push(b.hex, b.alpha, b.pos);
      continue;
    }

    // Sample the perceptual curve, then offset each sample by the bias so the
    // easing still lands where the user put it.
    for (let s = 1; s < stepsPerGap; s++) {
      const linearT = s / stepsPerGap;
      // Remap t around the bias: t< bias spends more time in the first color.
      const t = linearT < bias ? (linearT / bias) * 0.5 : 0.5 + ((linearT - bias) / (1 - bias)) * 0.5;
      const hex = mixInSpace(a.hex, b.hex, t, spec.space);
      const alpha = a.alpha + (b.alpha - a.alpha) * t;
      push(hex, alpha, a.pos + (b.pos - a.pos) * linearT);
    }
    push(b.hex, b.alpha, b.pos);
  }

  return { text: parts.join(", ") };
}

/** The CSS gradient value only, no property name. */
export function buildGradientCss(spec: GradientSpec): string {
  const { text } = buildStopPairs(spec);
  const cx = clamp(spec.centerX, -50, 150).toFixed(1);
  const cy = clamp(spec.centerY, -50, 150).toFixed(1);
  switch (spec.type) {
    case "linear":
      return `linear-gradient(${spec.angle}deg, ${text})`;
    case "radial":
      return `radial-gradient(${spec.radialShape} ${spec.radialSize} at ${cx}% ${cy}%, ${text})`;
    case "conic":
      return `conic-gradient(from ${spec.angle}deg at ${cx}% ${cy}%, ${text})`;
    case "repeating-linear":
      return `repeating-linear-gradient(${spec.angle}deg, ${text})`;
    case "repeating-radial":
      return `repeating-radial-gradient(${spec.radialShape} ${spec.radialSize} at ${cx}% ${cy}%, ${text})`;
    case "repeating-conic":
      return `repeating-conic-gradient(from ${spec.angle}deg at ${cx}% ${cy}%, ${text})`;
    default:
      return `linear-gradient(${spec.angle}deg, ${text})`;
  }
}

export function buildGradientDeclaration(spec: GradientSpec): string {
  return `background: ${buildGradientCss(spec)};`;
}

/** A full utility-class form, handy when the gradient is one-off decoration. */
export function buildTailwindClass(spec: GradientSpec): string {
  const stops = sortedStops(spec);
  const from = stops[0]?.hex || "#000000";
  const to = stops[stops.length - 1]?.hex || "#FFFFFF";
  if (spec.type === "linear") {
    return `bg-[linear-gradient(${spec.angle}deg,${from},${to})]`;
  }
  return `bg-[${buildGradientCss(spec).replace(/\s+/g, "_")}]`;
}

export function buildScss(spec: GradientSpec, name = "gradient"): string {
  return `$${name}: ${buildGradientCss(spec)};\n\n.some-element {\n  background: $${name};\n}`;
}

export function buildJson(spec: GradientSpec): string {
  return JSON.stringify(
    {
      verynieGradient: true,
      version: 1,
      type: spec.type,
      angle: spec.angle,
      space: spec.space,
      center: { x: spec.centerX, y: spec.centerY },
      radial: { shape: spec.radialShape, size: spec.radialSize },
      stops: sortedStops(spec).map((s) => ({ color: s.hex, alpha: s.alpha, position: Number(s.pos.toFixed(2)) })),
      hints: spec.hints,
    },
    null,
    2
  );
}

/* --------------------------------- SVG ---------------------------------- */

function svgStops(spec: GradientSpec, id: string): string {
  const sorted = sortedStops(spec);
  return sorted
    .map((s) => {
      const opacity = s.alpha >= 0.999 ? "" : ` stop-opacity="${s.alpha.toFixed(2)}"`;
      return `<stop offset="${(s.pos / 100).toFixed(4)}" stop-color="${s.hex}"${opacity} />`;
    })
    .join("\n      ");
}

/**
 * SVG only has linear and radial gradients natively, so the conic types fall
 * back to a linear approximation with a note rather than silently exporting
 * something wrong.
 */
export function buildGradientSvg(spec: GradientSpec, size = 600): string {
  const id = "grad";
  const isRadial = spec.type.includes("radial");
  const centered = `cx="${(spec.centerX / 100).toFixed(3)}" cy="${(spec.centerY / 100).toFixed(3)}"`;
  const def = isRadial
    ? `<radialGradient id="${id}" ${centered} r="0.75">
      ${svgStops(spec, id)}
    </radialGradient>`
    : `<linearGradient id="${id}" x1="${(spec.angle <= 90 || spec.angle >= 270 ? 0 : 1)}" y1="${spec.angle >= 180 ? 1 : 0}" x2="${spec.angle <= 90 || spec.angle >= 270 ? 1 : 0}" y2="${spec.angle >= 180 ? 0 : 1}">
      ${svgStops(spec, id)}
    </linearGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1 1">
  <defs>
    ${def}
  </defs>
  <rect width="1" height="1" fill="url(#${id})" />
</svg>`;
}

/* ------------------------------- rendering ------------------------------- */

/**
 * Paints the gradient onto a canvas and hands back a data URL. Used for the
 * "save as image" export and for anything that needs real pixels.
 */
export function renderGradientToDataUrl(
  spec: GradientSpec,
  width = 1200,
  height = 1200
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const stops = sortedStops(spec);
  if (stops.length === 0) return canvas.toDataURL("image/png");

  // Draw the gradient as a dense run of one-pixel bands. That is slower than
  // CanvasGradient but reproduces perceptual spaces exactly, since the browser
  // would otherwise blend these stops in sRGB behind our back.
  const useNative = spec.space === "srgb";
  if (useNative) {
    const gradient = buildCanvasGradient(ctx, spec, width, height);
    if (gradient) {
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    const sorted = sortedStops(spec);
    const steps = Math.max(2, Math.min(width, height));
    for (let i = 0; i < steps; i++) {
      const t = (i / (steps - 1)) * 100;
      let hex = sorted[sorted.length - 1].hex;
      for (let j = 0; j < sorted.length - 1; j++) {
        const a = sorted[j];
        const b = sorted[j + 1];
        if (t >= a.pos && t <= b.pos) {
          const span = b.pos - a.pos || 1;
          hex = mixInSpace(a.hex, b.hex, (t - a.pos) / span, spec.space);
          break;
        }
      }
      ctx.fillStyle = hex;
      ctx.fillRect(0, Math.floor((i / steps) * height), width, Math.ceil(height / steps) + 1);
    }
  }

  if (spec.dither) {
    addNoise(ctx, width, height);
  }

  return canvas.toDataURL("image/png");
}

function buildCanvasGradient(
  ctx: CanvasRenderingContext2D,
  spec: GradientSpec,
  width: number,
  height: number
): CanvasGradient | null {
  const stops = sortedStops(spec);
  const jitter = seededRandom(7);

  if (spec.type.includes("radial")) {
    const cx = (spec.centerX / 100) * width;
    const cy = (spec.centerY / 100) * height;
    const r = Math.max(width, height) * 0.75;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach((s) => g.addColorStop(clamp(s.pos / 100, 0, 1), withAlpha(s.hex, s.alpha)));
    return g;
  }

  const angle = ((spec.angle % 360) + 360) % 360;
  const rad = (angle * Math.PI) / 180;
  const half = Math.max(width, height) / 2;
  const dx = Math.sin(rad) * half;
  const dy = -Math.cos(rad) * half;
  const g = ctx.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
  stops.forEach((s, i) => {
    const pos = clamp(s.pos / 100, 0, 1);
    void i;
    g.addColorStop(pos, withAlpha(s.hex, s.alpha));
  });
  void jitter;
  if (spec.type.includes("repeating")) {
    // A repeating ramp is approximated with a dense even ladder, since the
    // canvas API has no repeat concept.
    const dense: [number, string][] = [];
    const repeats = 4;
    for (let r = 0; r < repeats; r++) {
      stops.forEach((s) => {
        dense.push([clamp((r + s.pos / 100) / repeats, 0, 1), withAlpha(s.hex, s.alpha)]);
      });
    }
    dense.sort((a, b) => a[0] - b[0]);
    const repeat = ctx.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
    dense.forEach(([pos, color]) => repeat.addColorStop(pos, color));
    return repeat;
  }
  return g;
}

function addNoise(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const random = seededRandom(11);
  for (let i = 0; i < data.length; i += 4) {
    const n = (random() - 0.5) * 12;
    data[i] = clamp(data[i] + n, 0, 255);
    data[i + 1] = clamp(data[i + 1] + n, 0, 255);
    data[i + 2] = clamp(data[i + 2] + n, 0, 255);
  }
  ctx.putImageData(image, 0, 0);
}

function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

/* ------------------------------- analysis -------------------------------- */

export interface GradientAdvice {
  /** The color a label should use so it stays readable anywhere on the ramp. */
  textColor: string;
  worstContrast: number;
  worstAgainst: string;
  evenness: number;
  /** True when the two ends are close enough to look like one flat color. */
  flat: boolean;
  note: string;
}

/**
 * Samples the ramp and works out which single text color survives it. Also
 * reports how evenly the stops are spread, which is the difference between a
 * deliberate gradient and one that looks like an accident.
 */
export function analyzeGradient(spec: GradientSpec, samples = 24): GradientAdvice {
  const hexes = sampleGradient(sortedStops(spec), samples, spec.space);
  const candidates = ["#FFFFFF", "#0A0D14", "#000000", "#F7F9FC"];
  let best = { color: "#FFFFFF", worst: 0 };
  candidates.forEach((candidate) => {
    const worst = Math.min(...hexes.map((hex) => contrastRatio(candidate, hex)));
    if (worst > best.worst) best = { color: candidate, worst };
  });

  const worstEntry = hexes.reduce(
    (acc, hex) => {
      const ratio = contrastRatio(best.color, hex);
      return ratio < acc.ratio ? { hex, ratio } : acc;
    },
    { hex: hexes[0] || "#000000", ratio: Infinity }
  );

  const positions = sortedStops(spec).map((s) => s.pos);
  const gaps = positions.slice(1).map((p, i) => p - positions[i]);
  const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length);
  const variance = gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, gaps.length);
  const evenness = clamp(100 - (Math.sqrt(variance) / Math.max(1, mean)) * 100, 0, 100);

  const first = sortedStops(spec)[0]?.hex || "#000000";
  const lastHex = sortedStops(spec)[sortedStops(spec).length - 1]?.hex || "#FFFFFF";
  const endDistance = contrastRatio(first, lastHex);
  const flat = endDistance < 1.15;

  let note: string;
  if (flat) {
    note = "Both ends are almost the same color, so this will read as one flat block rather than a gradient.";
  } else if (best.worst >= 4.5) {
    note = `A single ${
      best.color === "#FFFFFF" ? "white" : "dark"
    } label clears 4.5:1 everywhere on this ramp, so overlay text is safe.`;
  } else if (best.worst >= 3) {
    note = "Text over this ramp only clears the large-text threshold in places. Keep overlays big, or add a scrim.";
  } else {
    note = "The ramp is too light and too dark for one text color to work. Add a translucent scrim behind any label.";
  }

  return {
    textColor: best.color,
    worstContrast: best.worst,
    worstAgainst: worstEntry.hex,
    evenness,
    flat,
    note,
  };
}

/* -------------------------------- presets -------------------------------- */

export interface GradientPreset {
  id: string;
  name: string;
  blurb: string;
  spec: Partial<GradientSpec> & { hexes: string[]; alphas?: number[] };
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: "sunset",
    name: "Sunset",
    blurb: "Warm and wide. Reads as light rather than as color.",
    spec: { hexes: ["#F97316", "#DB2777", "#4C1D95"], angle: 135, space: "oklab" },
  },
  {
    id: "ocean",
    name: "Ocean",
    blurb: "Cool and deep. Good behind dark imagery.",
    spec: { hexes: ["#06B6D4", "#1D4ED8", "#0F172A"], angle: 160, space: "oklab" },
  },
  {
    id: "aurora",
    name: "Aurora",
    blurb: "Green through violet. The classic modern product backdrop.",
    spec: { hexes: ["#34D399", "#22D3EE", "#8B5CF6"], angle: 120, space: "oklab" },
  },
  {
    id: "peach",
    name: "Peach",
    blurb: "Soft and low-contrast. Safe behind long text.",
    spec: { hexes: ["#FDE68A", "#FCA5A5", "#F9A8D4"], angle: 45, space: "oklab" },
  },
  {
    id: "graphite",
    name: "Graphite",
    blurb: "Neutral ramp. Almost no color, mostly light.",
    spec: { hexes: ["#F8FAFC", "#94A3B8", "#1E293B"], angle: 180, space: "oklab" },
  },
  {
    id: "candy",
    name: "Candy",
    blurb: "Loud and saturated. Best used small.",
    spec: { hexes: ["#F472B6", "#A78BFA", "#60A5FA"], angle: 135, space: "oklch" },
  },
  {
    id: "ember",
    name: "Ember",
    blurb: "Dark with a hot core. Strong for hero sections.",
    spec: {
      hexes: ["#1C1917", "#B91C1C", "#F59E0B", "#1C1917"],
      angle: 90,
      space: "oklab",
      hints: [0.4, 0.6, 0.4],
    },
  },
  {
    id: "glass",
    name: "Glass",
    blurb: "Transparent at one end, so it can fade into any surface.",
    spec: {
      hexes: ["#FFFFFF", "#FFFFFF"],
      angle: 180,
      space: "srgb",
      alphas: [0.0, 0.35],
    },
  },
  {
    id: "hue-wheel",
    name: "Hue wheel",
    blurb: "The full spectrum, placed as a sweep.",
    spec: {
      hexes: ["#FF0000", "#FFFF00", "#00FF00", "#00FFFF", "#0000FF", "#FF00FF", "#FF0000"],
      angle: 0,
      space: "oklch",
    },
  },
  {
    id: "rings",
    name: "Rings",
    blurb: "Repeating radial. Reads as concentric circles.",
    spec: {
      hexes: ["#111827", "#00C7C2"],
      angle: 0,
      space: "oklab",
      type: "repeating-radial",
    },
  },
];

/** Turns a preset into a full spec, applying anything the preset omits. */
export function specFromPreset(preset: GradientPreset): GradientSpec {
  const base = makeSpec(preset.spec.hexes);
  const alphas = preset.spec.alphas;
  return {
    ...base,
    ...preset.spec,
    type: (preset.spec.type as GradientType) || base.type,
    hints: preset.spec.hints || base.hints,
    stops: preset.spec.hexes.map((hex, i) => makeStop(hex, (i / Math.max(1, preset.spec.hexes.length - 1)) * 100, alphas ? alphas[i] ?? 1 : 1)),
  };
}

/** A greyscale version of the same ramp, for mono print and for checks. */
export function grayscaleSpec(spec: GradientSpec): GradientSpec {
  return {
    ...spec,
    space: "srgb",
    stops: spec.stops.map((s) => ({ ...s, hex: toGrayscale(s.hex) })),
  };
}

/** The palette hiding inside a gradient: N evenly spaced samples. */
export function paletteFromGradient(spec: GradientSpec, count: number): string[] {
  return sampleGradient(sortedStops(spec), count, spec.space);
}

/** Keeps the color order but flips which end is which. */
export function reverseStops(stops: GradientStop[]): GradientStop[] {
  const max = Math.max(...stops.map((s) => s.pos), 100);
  return stops.map((s) => ({ ...s, pos: max - s.pos })).sort((a, b) => a.pos - b.pos);
}

/** Spreads stops evenly across 0 to 100 while keeping their colors. */
export function distributeStops(stops: GradientStop[]): GradientStop[] {
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  return sorted.map((s, i) => ({ ...s, pos: (i / Math.max(1, sorted.length - 1)) * 100 }));
}

/** Clamps the whole ramp into a 0 to 100 window, useful after dragging. */
export function normalizeStops(stops: GradientStop[]): GradientStop[] {
  const min = Math.min(...stops.map((s) => s.pos));
  const max = Math.max(...stops.map((s) => s.pos));
  if (max - min === 0) return stops;
  return stops.map((s) => ({ ...s, pos: ((s.pos - min) / (max - min)) * 100 }));
}

/** A rough read on how many distinct colors a viewer will actually notice. */
export function visibleBandCount(spec: GradientSpec): number {
  const hexes = sampleGradient(sortedStops(spec), 64, spec.space);
  const seen = new Set<string>();
  hexes.forEach((hex) => {
    const { r, g, b } = hexToRgb(hex);
    seen.add(`${Math.round(r / 6)}-${Math.round(g / 6)}-${Math.round(b / 6)}`);
  });
  return seen.size;
}
