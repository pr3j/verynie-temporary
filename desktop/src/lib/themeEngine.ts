/**
 * The theme model behind Theme Studio.
 *
 * A theme is a flat map of named tokens. That is the whole interface: any
 * theme, whether it came from a preset, was imported from a file, or was
 * built by hand in the editor, is just a record of those keys. The app merges
 * it over the active base theme, so a partial theme is legal and a full one
 * is simply more specific.
 *
 * Two shapes are accepted when reading a file:
 *
 *  1. The current one, `{ verynieTheme: true, version: 2, tokens: {...} }`.
 *  2. The original one, which only carried `primary` and `accent`. Old files
 *     keep working; the rest of the tokens are filled in from the matching
 *     base theme.
 */
import { clamp, contrastRatio, hexToHsl, hexToRgb, hslToHex, isValidHex, normalizeHex } from "./colorKit";

export const THEME_FORMAT_VERSION = 2;

/** Every token the interface reads, grouped for the editor. */
export const THEME_TOKEN_GROUPS: {
  id: string;
  label: string;
  hint: string;
  tokens: { key: string; label: string; hint: string }[];
}[] = [
  {
    id: "brand",
    label: "Brand hues",
    hint: "The two colors people recognize. Everything else supports these.",
    tokens: [
      { key: "primary", label: "Primary", hint: "Main brand color. Buttons, links, active states." },
      { key: "primaryBright", label: "Primary bright", hint: "Hover and focus version of the primary color." },
      { key: "accent", label: "Accent", hint: "The color that pulls the eye. Highlights and calls to action." },
      { key: "accentBright", label: "Accent bright", hint: "Hover and focus version of the accent color." },
      { key: "onAccent", label: "On accent", hint: "Text and icons that sit on top of the accent color." },
    ],
  },
  {
    id: "surfaces",
    label: "Surfaces",
    hint: "The stacked layers the interface is built from, back to front.",
    tokens: [
      { key: "canvas", label: "Canvas", hint: "The page background, furthest back." },
      { key: "surface", label: "Surface", hint: "Panels and cards." },
      { key: "surface2", label: "Surface 2", hint: "Inputs and recessed areas inside panels." },
      { key: "surfaceHover", label: "Surface hover", hint: "Row and button hover states." },
    ],
  },
  {
    id: "lines",
    label: "Lines",
    hint: "Borders. Two weights covers nearly every layout.",
    tokens: [
      { key: "border", label: "Border", hint: "Visible dividers and panel outlines." },
      { key: "borderSoft", label: "Border soft", hint: "Barely-there separators inside a surface." },
    ],
  },
  {
    id: "text",
    label: "Text",
    hint: "Three levels is enough: primary for content, secondary for support, tertiary for labels.",
    tokens: [
      { key: "textPrimary", label: "Text primary", hint: "Headings and body copy." },
      { key: "textSecondary", label: "Text secondary", hint: "Supporting sentences." },
      { key: "textTertiary", label: "Text tertiary", hint: "Labels, captions and metadata." },
    ],
  },
  {
    id: "status",
    label: "Status",
    hint: "Feedback colors. Keep them clearly distinct from the brand hues.",
    tokens: [
      { key: "danger", label: "Danger", hint: "Errors and destructive actions." },
      { key: "warning", label: "Warning", hint: "Caution and near-miss states." },
      { key: "success", label: "Success", hint: "Confirmations and passing checks." },
    ],
  },
];

export const THEME_TOKEN_KEYS: string[] = THEME_TOKEN_GROUPS.flatMap((g) =>
  g.tokens.map((t) => t.key)
);

export type ThemeTokens = Record<string, string>;

export interface SavedTheme {
  id: string;
  name: string;
  mode: "dark" | "light";
  tokens: ThemeTokens;
  /** Set when the theme came from a preset or a file, for display only. */
  origin?: string;
  createdAt?: string;
}

const DARK_BASE: ThemeTokens = {
  canvas: "#111827",
  surface: "#161D2E",
  surface2: "#1D2740",
  surfaceHover: "#232D4A",
  border: "#2A3350",
  borderSoft: "#1C2438",
  textPrimary: "#F3F5FA",
  textSecondary: "#9CA3C0",
  textTertiary: "#8B92B4",
  primary: "#3D32B8",
  primaryBright: "#5A4EF5",
  accent: "#00C7C2",
  accentBright: "#2EE6E0",
  danger: "#F0596B",
  warning: "#E8A33D",
  success: "#33D488",
  onAccent: "#06201F",
};

const LIGHT_BASE: ThemeTokens = {
  canvas: "#F7F9FC",
  surface: "#FFFFFF",
  surface2: "#EEF1F8",
  surfaceHover: "#E4E9F5",
  border: "#DDE2EE",
  borderSoft: "#E9ECF5",
  textPrimary: "#12141C",
  textSecondary: "#565D72",
  textTertiary: "#646C82",
  primary: "#1646A3",
  primaryBright: "#1F5CC9",
  accent: "#7446E8",
  accentBright: "#8B63F2",
  danger: "#D8394C",
  warning: "#C97F1C",
  success: "#1DA766",
  onAccent: "#FFFFFF",
};

export const BASE_THEMES: Record<"dark" | "light", ThemeTokens> = {
  dark: DARK_BASE,
  light: LIGHT_BASE,
};

/** Nudges a hue toward white; used to build the "bright" variants. */
function lighten(hex: string, amount: number): string {
  const { h, s, l } = hexToHsl(hex);
  return hslToHex({ h, s, l: clamp(l + amount, 0, 100) });
}

/** Picks whichever of black or white reads more clearly on a background. */
export function readableOn(hex: string): string {
  const dark = "#0A0D14";
  const light = "#FFFFFF";
  return contrastRatio(hex, dark) >= contrastRatio(hex, light) ? dark : light;
}

/**
 * Builds a complete theme from just the two brand hues. Neutrals and status
 * colors come from the matching base theme, which is what keeps a quick edit
 * from turning into a contrast problem.
 */
export function themeFromBrand(
  mode: "dark" | "light",
  primary: string,
  accent: string
): ThemeTokens {
  const base = BASE_THEMES[mode];
  const p = normalizeHex(primary) || base.primary;
  const a = normalizeHex(accent) || base.accent;
  return {
    ...base,
    primary: p,
    primaryBright: lighten(p, mode === "dark" ? 10 : 8),
    accent: a,
    accentBright: lighten(a, mode === "dark" ? 10 : 8),
    onAccent: readableOn(a),
  };
}

export interface ThemePreset {
  id: string;
  name: string;
  mode: "dark" | "light";
  blurb: string;
  tokens: ThemeTokens;
  /** Set when the preset came from an external pack, for display only. */
  origin?: string;
}

function preset(
  id: string,
  name: string,
  mode: "dark" | "light",
  blurb: string,
  primary: string,
  accent: string,
  tweaks: ThemeTokens = {}
): ThemePreset {
  return { id, name, mode, blurb, tokens: { ...themeFromBrand(mode, primary, accent), ...tweaks } };
}

/** Starting points. Deliberately broad, so most people find a close fit fast. */
export const THEME_PRESETS: ThemePreset[] = [
  preset("verynie-dark", "Verynie Night", "dark", "The shipped default. Indigo and teal on deep blue.", "#3D32B8", "#00C7C2"),
  preset("verynie-light", "Verynie Day", "light", "The shipped light theme. Deep blue and violet.", "#1646A3", "#7446E8"),
  preset("graphite", "Graphite", "dark", "No hue at all. Neutral greys with a single warm accent.", "#3F3F46", "#F59E0B", {
    canvas: "#0C0C0E",
    surface: "#141417",
    surface2: "#1C1C21",
    surfaceHover: "#26262C",
    border: "#2E2E36",
    borderSoft: "#1F1F25",
    textPrimary: "#F4F4F5",
    textSecondary: "#A1A1AA",
    textTertiary: "#8A8A93",
  }),
  preset("midnight", "Midnight", "dark", "Cool, low-contrast and easy on the eyes for long sessions.", "#2B3A8F", "#5B8DEF", {
    canvas: "#0B1120",
    surface: "#111A2E",
    surface2: "#18233C",
    surfaceHover: "#1F2C4A",
    border: "#26334F",
    borderSoft: "#18223A",
    textPrimary: "#EDF1FA",
    textSecondary: "#98A6C4",
    textTertiary: "#8394B5",
  }),
  preset("forest", "Forest", "dark", "Deep greens and a soft lime accent. Reads organic without going muddy.", "#1E5B45", "#A3E635", {
    canvas: "#0C1512",
    surface: "#12201B",
    surface2: "#192C25",
    surfaceHover: "#21382F",
    border: "#264036",
    borderSoft: "#1A2A23",
    textPrimary: "#EDF6F1",
    textSecondary: "#9DB8AC",
    textTertiary: "#88A79A",
  }),
  preset("sunset", "Sunset", "dark", "Warm and energetic. Good for anything consumer-facing.", "#7C2D12", "#FB923C", {
    canvas: "#17100D",
    surface: "#211712",
    surface2: "#2C1F18",
    surfaceHover: "#39281F",
    border: "#433025",
    borderSoft: "#2A1E18",
    textPrimary: "#FBF1EC",
    textSecondary: "#C6A99B",
    textTertiary: "#B29183",
  }),
  preset("paper", "Paper", "light", "Warm off-white pages with ink-blue brand colors.", "#1F3A93", "#C2410C", {
    canvas: "#FBF7F0",
    surface: "#FFFFFF",
    surface2: "#F2EBE0",
    surfaceHover: "#EAE1D3",
    border: "#DED3C2",
    borderSoft: "#EDE5D9",
    textPrimary: "#1B1815",
    textSecondary: "#5B5249",
    textTertiary: "#6A6055",
  }),
  preset("studio", "Studio", "light", "Crisp white with a magenta accent. Reads sharp and modern.", "#111827", "#DB2777", {
    canvas: "#FFFFFF",
    surface: "#F8F8FB",
    surface2: "#F0F0F5",
    surfaceHover: "#E6E6EE",
    border: "#DCDCE4",
    borderSoft: "#EDEDF2",
    textPrimary: "#101014",
    textSecondary: "#55555F",
    textTertiary: "#63636D",
  }),
  preset("high-contrast", "High contrast", "light", "Maximum separation for bright rooms and low-vision use.", "#000000", "#B91C1C", {
    canvas: "#FFFFFF",
    surface: "#FFFFFF",
    surface2: "#F2F2F2",
    surfaceHover: "#E6E6E6",
    border: "#000000",
    borderSoft: "#BFBFBF",
    textPrimary: "#000000",
    textSecondary: "#333333",
    textTertiary: "#3D3D3D",
  }),
];

/* ------------------------------- validation ------------------------------ */

export interface ThemeDiagnostic {
  label: string;
  ratio: number;
  level: "pass" | "warn" | "fail";
  note: string;
}

/**
 * Checks the pairs that actually decide whether a theme is usable. These are
 * the same thresholds the accessibility screens use, applied to the
 * interface's own colors rather than to a palette.
 */
export function themeDiagnostics(tokens: ThemeTokens): ThemeDiagnostic[] {
  const pairs: { label: string; fg: string; bg: string; min: number; note: string }[] = [
    { label: "Body text on canvas", fg: tokens.textPrimary, bg: tokens.canvas, min: 4.5, note: "Paragraphs and headings." },
    { label: "Body text on surface", fg: tokens.textPrimary, bg: tokens.surface, min: 4.5, note: "Text inside panels and cards." },
    { label: "Supporting text on canvas", fg: tokens.textSecondary, bg: tokens.canvas, min: 4.5, note: "Second-level sentences." },
    { label: "Labels on surface", fg: tokens.textTertiary, bg: tokens.surface, min: 3, note: "Small labels and metadata." },
    { label: "Text on accent", fg: tokens.onAccent, bg: tokens.accent, min: 4.5, note: "Buttons and pills that use the accent color." },
    { label: "Border against canvas", fg: tokens.border, bg: tokens.canvas, min: 1.5, note: "Panel outlines. Needs to be visible, not readable." },
  ];
  return pairs.map((p) => {
    const fg = normalizeHex(p.fg) || "#000000";
    const bg = normalizeHex(p.bg) || "#FFFFFF";
    const ratio = contrastRatio(fg, bg);
    const level = ratio >= p.min ? "pass" : ratio >= p.min * 0.8 ? "warn" : "fail";
    return { label: p.label, ratio, level, note: p.note };
  });
}

/** A quick read on whether two brand hues are distinguishable from each other. */
export function brandSeparation(primary: string, accent: string): { ok: boolean; note: string } {
  const p = hexToHsl(primary);
  const a = hexToHsl(accent);
  let hueDistance = Math.abs(p.h - a.h);
  if (hueDistance > 180) hueDistance = 360 - hueDistance;
  if (hueDistance < 12 && Math.abs(p.l - a.l) < 12) {
    return { ok: false, note: "Primary and accent are nearly the same color, so neither will stand out." };
  }
  if (hueDistance < 20) {
    return { ok: true, note: "Primary and accent sit close on the wheel. The result stays calm and monochrome-leaning." };
  }
  return { ok: true, note: "Primary and accent are clearly separate hues. Expect good contrast between them." };
}

/* ------------------------------ file format ------------------------------ */

export interface ThemeFile {
  verynieTheme: true;
  version: number;
  name: string;
  mode: "dark" | "light";
  tokens: ThemeTokens;
  exportedAt: string;
}

export function buildThemeFile(theme: { name: string; mode: "dark" | "light"; tokens: ThemeTokens }): ThemeFile {
  return {
    verynieTheme: true,
    version: THEME_FORMAT_VERSION,
    name: theme.name,
    mode: theme.mode,
    tokens: { ...theme.tokens },
    exportedAt: new Date().toISOString(),
  };
}

/**
 * Reads anything theme-shaped and returns a usable theme, or null when the
 * file has no recognisable colors in it. Handles the original two-color
 * format as well as the current full-token one.
 */
export function parseThemeFile(raw: unknown): { name: string; mode: "dark" | "light"; tokens: ThemeTokens; origin: string } | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as any;
  const mode: "dark" | "light" = obj.mode === "light" ? "light" : "dark";
  const name = typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : "Imported theme";

  // Current format: tokens at the top level or under `tokens`.
  const tokenSource = obj.tokens && typeof obj.tokens === "object" ? obj.tokens : obj;
  const tokens: ThemeTokens = {};
  let found = 0;
  THEME_TOKEN_KEYS.forEach((key) => {
    const value = tokenSource[key];
    if (typeof value === "string" && isValidHex(value)) {
      tokens[key] = normalizeHex(value)!;
      found++;
    }
  });

  // Original format: only primary and accent were ever written.
  if (found < 2) {
    const legacyPrimary = normalizeHex(obj.primary);
    const legacyAccent = normalizeHex(obj.accent);
    if (!legacyPrimary && !legacyAccent) return null;
    const built = themeFromBrand(mode, legacyPrimary || BASE_THEMES[mode].primary, legacyAccent || BASE_THEMES[mode].accent);
    return { name, mode, tokens: built, origin: "imported" };
  }

  const merged = { ...BASE_THEMES[mode], ...tokens };
  return { name, mode, tokens: merged, origin: "imported" };
}

/** A readable filename for an exported theme. */
export function themeFileName(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `verynie-theme-${slug || "theme"}.json`;
}

/** Short text summary used on theme cards. */
export function themeSummary(tokens: ThemeTokens): string {
  const p = hexToHsl(tokens.primary || "#000000");
  const a = hexToHsl(tokens.accent || "#000000");
  return `${Math.round(p.h)} deg primary, ${Math.round(a.h)} deg accent`;
}
