// Converts the mh3nj VS Code theme JSONs (D:\vsc\theme\mh3nj-themes) into
// Verynie's 16-token theme model and emits src/lib/mh3njThemes.ts.
// Run with: node scripts/convert-mh3nj.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SRC_DIR = "D:/vsc/theme/mh3nj-themes";
const OUT_FILE = resolve(dirname(fileURLToPath(import.meta.url)), "../src/lib/mh3njThemes.ts");

function hexToRgba(hex) {
  let h = String(hex).replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6 && h.length !== 8) return null;
  // VS Code writes #RRGGBBAA.
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  if ([r, g, b, a].some(Number.isNaN)) return null;
  return { r, g, b, a };
}

function rgbToHsl({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
    else if (max === gn) h = ((bn - rn) / d + 2) * 60;
    else h = ((rn - gn) / d + 4) * 60;
  }
  return { h, s, l };
}

function hslToRgb({ h, s, l }) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

// Same convention as the app: the "bright" variant is the hue nudged lighter.
function lighten(hex, amount) {
  const c = hexToRgba(hex);
  if (!c) return null;
  const hsl = rgbToHsl(c);
  const out = hslToRgb({ h: hsl.h, s: hsl.s, l: Math.min(1, hsl.l + amount) });
  return rgbaToHex(out);
}

function rgbaToHex({ r, g, b }) {
  const t = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${t(r)}${t(g)}${t(b)}`;
}

// Composites a possibly-transparent VS Code color over a background.
function resolveColor(colors, key, bg) {
  const raw = colors[key];
  if (!raw) return null;
  const c = hexToRgba(raw);
  if (!c) return null;
  if (c.a >= 1) return rgbaToHex(c);
  if (!bg) return null;
  const base = hexToRgba(bg);
  if (!base) return null;
  return rgbaToHex({
    r: c.r * c.a + base.r * (1 - c.a),
    g: c.g * c.a + base.g * (1 - c.a),
    b: c.b * c.a + base.b * (1 - c.a),
  });
}

// Tries each key in order, first one that resolves wins.
function pick(colors, keys, bg) {
  for (const k of keys) {
    const v = resolveColor(colors, k, bg);
    if (v) return v;
  }
  return null;
}

const files = readdirSync(SRC_DIR).filter((f) => /\.json$/.test(f)).sort();
const themes = [];
let skipped = 0;

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(SRC_DIR, file), "utf8"));
  if (!raw.colors) { skipped++; continue; }
  const c = raw.colors;

  const canvas = resolveColor(c, "editor.background") || (raw.type === "light" ? "#F7F9FC" : "#111827");
  const primary = pick(c, ["button.background", "activityBarBadge.background", "badge.background"], canvas) || canvas;
  const accent = pick(c, ["activityBarBadge.background", "badge.background", "focusBorder"], canvas) || canvas;
  const tokens = {
    canvas,
    surface: pick(c, ["sideBar.background", "activityBar.background"], canvas) || canvas,
    surface2: pick(c, ["input.background", "dropdown.background"], canvas) || canvas,
    surfaceHover: pick(c, ["list.hoverBackground", "editorWidget.background"], canvas) || canvas,
    border: pick(c, ["editorGroup.border", "panel.border", "sideBar.border"], canvas) || canvas,
    borderSoft: pick(c, ["editor.lineHighlightBackground", "editorGroupHeader.tabsBackground"], canvas) || canvas,
    textPrimary: pick(c, ["editor.foreground", "foreground"], canvas) || (raw.type === "light" ? "#12141C" : "#F3F5FA"),
    textSecondary: pick(c, ["descriptionForeground", "editor.foreground"], canvas) || canvas,
    textTertiary: pick(c, ["disabledForeground"], canvas) || canvas,
    primary,
    primaryBright: pick(c, ["button.hoverBackground"], canvas) || lighten(primary, 0.08) || primary,
    accent,
    accentBright: lighten(accent, raw.type === "light" ? 0.06 : 0.1) || accent,
    danger: pick(c, ["errorForeground"], canvas) || "#F0596B",
    warning: pick(c, ["editorWarning.foreground", "terminal.ansiYellow"], canvas) || "#E8A33D",
    success: pick(c, ["terminal.ansiBrightGreen", "charts.green", "terminal.ansiGreen"], canvas) || "#33D488",
    onAccent: pick(c, ["activityBarBadge.foreground", "badge.foreground", "button.foreground"], canvas) || (raw.type === "light" ? "#FFFFFF" : "#0A0D14"),
  };

  themes.push({
    id: `mh3nj-${raw.type}-${file.replace(/\.json$/, "")}`,
    name: raw.name || file.replace(/\.json$/, ""),
    mode: raw.type === "light" ? "light" : "dark",
    blurb: `A ${raw.type === "light" ? "light" : "dark"} theme from the mh3nj pack, based on ${raw.name || file.replace(/\.json$/, "")}.`,
    origin: "mh3nj",
    tokens,
  });
}

const header = `// Generated by scripts/convert-mh3nj.mjs from the mh3nj VS Code theme pack.
// Do not edit by hand; rerun the script after touching the source JSONs.
import type { ThemePreset } from "./themeEngine";

export const MH3NJ_THEMES: ThemePreset[] = `;

const body = JSON.stringify(themes, null, 2)
  .replace(/"([a-zA-Z]+)":/g, "$1:")
  .replace(/"tokens":/g, "tokens:");

writeFileSync(OUT_FILE, header + body + ";\n", "utf8");
console.log(`Wrote ${themes.length} themes (${skipped} skipped) to ${OUT_FILE}`);
