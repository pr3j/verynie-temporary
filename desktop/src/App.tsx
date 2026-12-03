import React, { useState, useEffect, useRef, useMemo, useCallback, useReducer, createContext, useContext } from "react";
import pkg from "../package.json";
import {
  LayoutDashboard, Eye, Palette, Contrast, Droplets, Pipette, Sparkles,
  Sun, Moon, Command, RotateCcw, RotateCw, Copy, Check, X, Plus,
  Lock, Unlock, RefreshCw, Image as ImageIcon, Download, Target,
  Search, Send, Trash2, Save, Info, ArrowRight, ArrowUpRight,
  Loader2, Shuffle, PlusCircle, FolderOpen, FlaskConical,
  Layers, GripVertical, Upload, Briefcase, Ruler, ChevronDown, BookOpen, Paintbrush, Images,
  Wand2, Play, Workflow, ChevronUp, PanelRight, Type, Terminal, AlertTriangle, Pin, FileDown, Monitor, Star, History, ShieldCheck, Globe, BarChart3, Printer,
  Settings, KeyRound, Trash,
  Sliders, Clock, ArrowLeftRight, ChevronRight, ChevronLeft, MoreVertical, Pencil,
  Tags, Filter, Layers3, Gauge, Lightbulb, GraduationCap, BookMarked, Sparkle,
  SwatchBook, Blend, MoveHorizontal, Share2, ExternalLink, FileJson, ArrowDownUp,
  Grid3x3, Square, CircleDashed, ListTree, Clock3, Boxes, CircleDot
} from "lucide-react";

/* ---- desktop (Tauri) integration, see each module's header comment ---- */
import { isTauri } from "./lib/tauri-env";
import { askVerynieAI as askVerynieAIDesktop, listLocalModels, type AiProvider } from "./lib/ai";
import { saveApiKey, hasApiKey, listApiKeyStatus, deleteApiKey } from "./lib/keys";
import { getLicenseStatus, activateLicense } from "./lib/license";
import { open } from "@tauri-apps/plugin-dialog";
import { saveTextFileNative, saveBinaryFileNative, saveDataUrlFileNative, openJsonFileNative } from "./lib/files";
import { listProjects as dbListProjects, createProject as dbCreateProject, deleteProject as dbDeleteProject } from "./lib/projects";
import { setAutostart, getAutostartStatus } from "./lib/autostart";
import { extractPaletteNative, buildAseFileNative, type ExtractMethod } from "./lib/colorEngine";

/* ---- newer engine modules: roles, themes, gradients, explorer, lessons ---- */
import {
  contrastRatio as kitContrast, hexToHsl, hexToRgb as kitHexToRgb,
  hslToHex, hsvToHex, mixInSpace, normalizeHex as kitNormalizeHex,
  toGrayscale, grayscaleInk, uid as kitUid, describeHue,
  INTERP_SPACES, sampleGradient, type InterpSpace,
} from "./lib/colorKit";
import {
  BASE_THEMES, THEME_PRESETS, THEME_TOKEN_GROUPS, THEME_TOKEN_KEYS, buildThemeFile,
  parseThemeFile, themeDiagnostics, themeFromBrand, themeFileName, themeSummary,
  brandSeparation, readableOn, type ThemeTokens, type SavedTheme, type ThemePreset,
} from "./lib/themeEngine";
import {
  COLOR_ROOT, collectLeavesUnique, findNode, totalColorCount,
  type ColorNode,
} from "./lib/colorFamilies";
import {
  ARCHETYPES, INDUSTRIES, COMBO_HARMONIES, DIM_HINT, DIM_LABEL, DIM_ORDER,
  averagePaletteScores, bestInBranch, briefTarget, briefWeights, colorScores, fitOf,
  rankCombos, rankSolos, scoreAgainst, strongestDims, type RankedColor,
} from "./lib/brandEngine";
import {
  GRADIENT_TYPES, LINEAR_DIRECTIONS, RADIAL_SHAPES, RADIAL_SIZES, HINT_EASINGS,
  GRADIENT_PRESETS, GRADIENT_SPACES, makeSpec, makeStop, specFromPreset, sortedStops,
  buildGradientCss, buildGradientDeclaration, buildTailwindClass, buildScss, buildJson,
  buildGradientSvg, renderGradientToDataUrl, analyzeGradient, grayscaleSpec,
  paletteFromGradient, reverseStops, distributeStops, normalizeStops, visibleBandCount,
  type GradientSpec, type GradientStop, type GradientType,
} from "./lib/gradientEngine";
import {
  ROLE_KINDS, ROLE_PRESETS, assignRoles, rolesFromPreset, checkRoles, roleLabelBlank,
  rolesToCssVariables, rolesToDesignTokens, rolesToJson, kindById, type ColorRole,
} from "./lib/roles";
import { LESSONS, LESSON_TRACKS, GLOSSARY, type Lesson } from "./lib/lessons";
import { I18nCtx, useI18n, LANGS, translate, translateList, type Lang, type I18n } from "./lib/i18n";
import { MH3NJ_THEMES } from "./lib/mh3njThemes";
import { updateTrayIcon } from "./lib/tray";

/* =========================================================================
   VERYNIE: Color Intelligence Platform
   A working flagship build of the core color engines from the spec,
   themed exactly on the two provided logo marks.
   ========================================================================= */

/* ---------------------------- brand tokens ---------------------------- */
/* Colors sampled directly from the two uploaded logo files. */
const THEMES = {
  dark: {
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
  },
  light: {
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
  },
};

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&family=Vazirmatn:wght@400;500;600;700&display=swap');`;

/* ---------------------------- generic helpers ---------------------------- */
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const uid = () => Math.random().toString(36).slice(2, 10);

function copyToClipboard(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  return false;
}

async function downloadTextFile(filename, content, mime = "text/plain") {
  if (isTauri()) {
    try {
      const saved = await saveTextFileNative(filename, content);
      if (saved) return true;
      // user cancelled the native dialog, treat as a no-op, not a fallback trigger
      return false;
    } catch (e) {
      // fall through to the Blob trick below as a last resort
    }
  }
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (e) {
    return false;
  }
}

async function downloadDataUrl(filename, dataUrl) {
  if (isTauri()) {
    try {
      const saved = await saveDataUrlFileNative(filename, dataUrl);
      if (saved) return true;
      return false;
    } catch (e) {
      // fall through
    }
  }
  try {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch (e) {
    return false;
  }
}

function ensureGoogleFont(families) {
  try {
    families.filter(Boolean).forEach((fam) => {
      const id = "gf-" + fam.replace(/\s+/g, "-").toLowerCase();
      if (document.getElementById(id)) return;
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam).replace(/%20/g, "+")}:wght@400;500;600;700&display=swap`;
      document.head.appendChild(link);
    });
  } catch (e) {}
}

/* ---------------------------- color conversions ---------------------------- */
function hexToRgb(hex) {
  if (!hex) return { r: 0, g: 0, b: 0 };
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const num = parseInt(h, 16) || 0;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex({ r, g, b }) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return ("#" + toHex(r) + toHex(g) + toHex(b)).toUpperCase();
}

function isValidHex(hex) {
  return /^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test((hex || "").trim());
}

function normalizeHex(hex) {
  if (!isValidHex(hex)) return null;
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return ("#" + h).toUpperCase();
}

function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToRgb({ h, s, l }) {
  h = ((h % 360) + 360) % 360; h /= 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return { r: r * 255, g: g * 255, b: b * 255 };
}

function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  if (d !== 0) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, v: v * 100 };
}

function rgbToCmyk({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = (1 - r - k) / (1 - k);
  const m = (1 - g - k) / (1 - k);
  const y = (1 - b - k) / (1 - k);
  return { c: c * 100, m: m * 100, y: y * 100, k: k * 100 };
}

function hueRgb(h, s = 100, l = 50) { return hslToRgb({ h, s, l }); }

/* ---------------------------- print production ---------------------------- */
function inkCoverage(cmyk) { return cmyk.c + cmyk.m + cmyk.y + cmyk.k; }
function richBlackAdvice(hex, tr: (key: string, vars?: Record<string, string | number>) => string = (key) => key) {
  const { s, l } = rgbToHsl(hexToRgb(hex));
  if (s < 15 && l < 15) return tWord(tr, "print.richBlackAdvice", "Reads as a near-black. A K-only black can look flat and slightly gray on large printed areas, consider a rich black (roughly C60 M40 Y40 K100) for deeper, denser coverage.");
  return null;
}
function gamutRisk(hex) {
  const { h, s } = rgbToHsl(hexToRgb(hex));
  const inRiskyHueBand = (h >= 90 && h <= 260); // vivid greens through blues/cyans
  if (s > 78 && inRiskyHueBand) return "high";
  if (s > 85) return "moderate";
  return "low";
}
function printSafeVariant(hex) {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb({ h, s: clamp(s - 22, 20, 100), l: clamp(l - 4, 8, 92) }));
}

/* ---------------------------- accessibility math ---------------------------- */
function relLuminance({ r, g, b }) {
  const chan = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
}

function contrastRatio(hexA, hexB) {
  const L1 = relLuminance(hexToRgb(hexA));
  const L2 = relLuminance(hexToRgb(hexB));
  const lighter = Math.max(L1, L2), darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

function wcagVerdict(ratio) {
  return {
    normalAA: ratio >= 4.5, normalAAA: ratio >= 7,
    largeAA: ratio >= 3, largeAAA: ratio >= 4.5,
    uiAA: ratio >= 3,
  };
}

/* Approximate, unofficial APCA-style implementation (APCA-W3 0.1.9 shape).
   Not a certified APCA value, flagged as approximate everywhere it's shown. */
function apcaY({ r, g, b }) {
  const p = (v) => Math.pow(v / 255, 2.4);
  return 0.2126729 * p(r) + 0.7151522 * p(g) + 0.0721750 * p(b);
}
function apcaContrast(hexText, hexBg) {
  const txtY = apcaY(hexToRgb(hexText));
  const bgY = apcaY(hexToRgb(hexBg));
  const blkThrs = 0.022, blkClmp = 1.414, scale = 1.14, loClip = 0.1, deltaYmin = 0.0005;
  const soft = (y) => (y > blkThrs ? y : y + Math.pow(blkThrs - y, blkClmp));
  const sT = soft(txtY), sB = soft(bgY);
  if (Math.abs(sB - sT) < deltaYmin) return 0;
  let sapc, out;
  if (sB > sT) {
    sapc = (Math.pow(sB, 0.56) - Math.pow(sT, 0.57)) * scale;
    out = sapc < loClip ? 0 : sapc - 0.027;
  } else {
    sapc = (Math.pow(sB, 0.65) - Math.pow(sT, 0.62)) * scale;
    out = sapc > -loClip ? 0 : sapc + 0.027;
  }
  return out * 100;
}
/* Simplified directional guidance loosely modeled on APCA's Bronze conformance tiers,
   not a reproduction of the certified lookup table, just a rough sizing steer. */
function apcaGuidance(lc, tr: (key: string, vars?: Record<string, string | number>) => string = (key) => key) {
  const a = Math.abs(lc);
  if (a >= 90) return tWord(tr, "a11y.apca.anySize", "Comfortable at any body text size or weight.");
  if (a >= 75) return tWord(tr, "a11y.apca.body14", "Body text from ~14px regular, or ~12px bold.");
  if (a >= 60) return tWord(tr, "a11y.apca.body18", "Body text from ~18px regular, or ~14px bold.");
  if (a >= 45) return tWord(tr, "a11y.apca.largeOnly", "Large text only: 24px+ regular, or ~18px bold.");
  if (a >= 30) return tWord(tr, "a11y.apca.spotOnly", "Spot text / large headlines only, 36px+.");
  if (a >= 15) return tWord(tr, "a11y.apca.decorative", "Decorative or disabled-state use, not for text.");
  return tWord(tr, "a11y.apca.notSuitable", "Not suitable for text at any size.");
}

/* Simplified colorblindness simulation matrices (industry-common approximations,
   applied directly on sRGB, a visual approximation, not a clinical model). */
const CB_MATRICES = {
  protanopia: [[0.567, 0.433, 0], [0.558, 0.442, 0], [0, 0.242, 0.758]],
  deuteranopia: [[0.625, 0.375, 0], [0.7, 0.3, 0], [0, 0.3, 0.7]],
  tritanopia: [[0.95, 0.05, 0], [0, 0.433, 0.567], [0, 0.475, 0.525]],
};
function simulateColorBlind(hex, type) {
  if (type === "none") return hex;
  const { r, g, b } = hexToRgb(hex);
  if (type === "achromatopsia") {
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    return rgbToHex({ r: gray, g: gray, b: gray });
  }
  const m = CB_MATRICES[type];
  if (!m) return hex;
  return rgbToHex({
    r: m[0][0] * r + m[0][1] * g + m[0][2] * b,
    g: m[1][0] * r + m[1][1] * g + m[1][2] * b,
    b: m[2][0] * r + m[2][1] * g + m[2][2] * b,
  });
}

/* ---------------------------- naming & scoring heuristics ---------------------------- */
const HUE_NAMES = [
  [0, 8, "Red"], [8, 20, "Vermilion"], [20, 35, "Amber"], [35, 48, "Gold"],
  [48, 65, "Yellow"], [65, 90, "Lime"], [90, 120, "Green"], [120, 150, "Emerald"],
  [150, 170, "Jade"], [170, 190, "Teal"], [190, 205, "Cyan"], [205, 225, "Azure"],
  [225, 245, "Blue"], [245, 262, "Indigo"], [262, 280, "Violet"], [280, 300, "Purple"],
  [300, 320, "Magenta"], [320, 340, "Fuchsia"], [340, 352, "Rose"], [352, 360, "Red"],
];
/* Looks a stable color.* key up through tr; when tr is the identity default
   (no translator supplied) the original English word is returned unchanged. */
function tWord(tr, key, word) {
  const out = tr(key);
  return out === key ? word : out;
}
function hueName(h, tr: (k: string) => string = (k) => k) {
  h = ((h % 360) + 360) % 360;
  for (const [a, b, name] of HUE_NAMES) if (h >= a && h < b) return tWord(tr, `color.hue.${String(name).toLowerCase()}`, String(name));
  return tWord(tr, "color.hue.red", "Red");
}
function lightnessModifier(l, s, tr: (k: string) => string = (k) => k) {
  if (s < 12) return l > 85 ? tWord(tr, "color.mod.offWhite", "Off-White") : l < 15 ? tWord(tr, "color.mod.nearBlack", "Near-Black") : tWord(tr, "color.mod.grey", "Grey");
  if (l > 88) return tWord(tr, "color.mod.pale", "Pale");
  if (l > 72) return tWord(tr, "color.mod.light", "Light");
  if (l < 18) return tWord(tr, "color.mod.deep", "Deep");
  if (l < 32) return tWord(tr, "color.mod.dark", "Dark");
  if (s > 80) return tWord(tr, "color.mod.vivid", "Vivid");
  if (s < 30) return tWord(tr, "color.mod.muted", "Muted");
  return "";
}
function colorDisplayName(hex, tr: (k: string) => string = (k) => k) {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  const mod = lightnessModifier(l, s, tr);
  const base = s < 12 ? "" : hueName(h, tr);
  return [mod, base].filter(Boolean).join(" ") || tWord(tr, "color.mod.grey", "Grey");
}

function warmCoolPrecise(h, tr: (k: string) => string = (k) => k) {
  h = ((h % 360) + 360) % 360;
  if (h < 70) return tWord(tr, "color.mood.warm", "Warm");
  if (h < 200) return tWord(tr, "color.mood.cool", "Cool");
  if (h < 330) return tWord(tr, "color.mood.cool", "Cool");
  return tWord(tr, "color.mood.warm", "Warm");
}

/* colorScores moved to src/lib/brandEngine.ts, next to the reverse lookup that
   uses the same six dimensions. */
function moodTags(hex, tr: (k: string) => string = (k) => k) {
  const { s, l } = rgbToHsl(hexToRgb(hex));
  const scores = colorScores(hex);
  const tags = [];
  const top = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  tags.push(tWord(tr, `brand.dim.${top[0]}.label`, DIM_LABEL[top[0]]));
  if (s < 15) tags.push(tWord(tr, "color.mood.neutral", "Neutral"));
  if (l > 90) tags.push(tWord(tr, "color.mood.airy", "Airy"));
  if (l < 12) tags.push(tWord(tr, "color.mood.grounded", "Grounded"));
  if (s > 85) tags.push(tWord(tr, "color.mood.bold", "Bold"));
  return [...new Set(tags)];
}

/* ============================== cross-cultural color meaning (reference) ============================== */
function psychHueFamily(h, s, l, tr: (k: string) => string = (k) => k) {
  if (s < 12) return l > 85 ? tWord(tr, "color.psych.white", "White") : l < 15 ? tWord(tr, "color.psych.black", "Black") : tWord(tr, "color.psych.gray", "Gray");
  if (l < 22 && s < 35) return tWord(tr, "color.psych.brown", "Brown");
  if (h < 15 || h >= 345) return tWord(tr, "color.psych.red", "Red");
  if (h < 45) return tWord(tr, "color.psych.orange", "Orange");
  if (h < 65) return tWord(tr, "color.psych.yellow", "Yellow");
  if (h < 170) return tWord(tr, "color.psych.green", "Green");
  if (h < 250) return tWord(tr, "color.psych.blue", "Blue");
  if (h < 290) return tWord(tr, "color.psych.purple", "Purple");
  if (h < 345) return tWord(tr, "color.psych.pink", "Pink");
  return tWord(tr, "color.psych.red", "Red");
}
const CULTURAL_COLOR_MEANINGS = {
  Red: {
    western: "Urgency, passion and danger, also appetite, which is why it's common in food branding.",
    eastAsian: "Luck and celebration in Chinese culture; the traditional color of weddings and New Year.",
    southAsian: "Purity and fertility in Hindu tradition; a common bridal color across India.",
    middleEastern: "Warmth and hospitality, with caution connotations in some regional contexts.",
  },
  Orange: {
    western: "Energy, affordability and playfulness, common in retail sales and fast-casual dining.",
    eastAsian: "Linked to spirituality in some Buddhist traditions (monks' robes) and to happiness.",
    southAsian: "A sacred color in Hinduism, tied to saffron and purity.",
    middleEastern: "Warmth and earthiness, generally less symbolically loaded than red.",
  },
  Yellow: {
    western: "Optimism and caution at once, cheerful in branding, but also standard warning signage.",
    eastAsian: "Historically the color reserved for Chinese emperors; still reads as prestige.",
    southAsian: "Associated with knowledge and learning, worn during several religious festivals.",
    middleEastern: "Can carry negative connotations (mourning, envy) in some regional traditions.",
  },
  Green: {
    western: "Growth and sustainability, also money in US currency contexts, and 'go' in traffic systems.",
    eastAsian: "Fertility and health, though certain shades carry infidelity connotations in Chinese folklore.",
    southAsian: "New beginnings and harvest; also specifically associated with Islam in the region.",
    middleEastern: "The color most closely tied to Islam; considered sacred and paradisiacal.",
  },
  Blue: {
    western: "Trust, stability and corporate reliability, arguably the safest brand color globally.",
    eastAsian: "Immortality and healing in some Chinese traditions; broadly reads as calm.",
    southAsian: "Associated with Krishna in Hindu iconography, divinity and protection.",
    middleEastern: "Protective, blue amulets such as the 'evil eye' are common across the region.",
  },
  Purple: {
    western: "Luxury and creativity, historically tied to royalty due to the cost of ancient dye.",
    eastAsian: "Nobility and spiritual awareness in Chinese tradition, a color of high status.",
    southAsian: "Linked to power and wealth, though less prominent than red or saffron.",
    middleEastern: "Historically royal, similar to the Western association.",
  },
  Pink: {
    western: "Softness and modern femininity, a fairly recent, 20th-century branding association.",
    eastAsian: "Youth and springtime in Japan, closely tied to cherry blossoms.",
    southAsian: "A celebratory, everyday color with no strong gendered association historically.",
    middleEastern: "Less symbolically prominent; generally reads as gentle and modern.",
  },
  Brown: {
    western: "Earthiness and reliability, a 'natural' materials cue (wood, leather, coffee).",
    eastAsian: "Neutral and grounding, less symbolically charged than the primary hues.",
    southAsian: "Tied to earth and harvest in agrarian contexts.",
    middleEastern: "Reflects the desert landscape; reads as warm and traditional.",
  },
  Black: {
    western: "Elegance and formality in fashion, but also the color of mourning at funerals.",
    eastAsian: "Also a mourning color in much of East Asia, though increasingly read as sophisticated in branding.",
    southAsian: "Can carry protective superstition (warding off evil) but is inauspicious for celebrations.",
    middleEastern: "Formal and elegant; traditional for some garments such as the abaya.",
  },
  White: {
    western: "Purity, simplicity and cleanliness, the default 'blank canvas' color.",
    eastAsian: "Mourning and funerals in China, Korea and parts of Japan, nearly the opposite of Western bridal white.",
    southAsian: "Associated with mourning and widowhood in Hindu tradition, alongside purity.",
    middleEastern: "Purity and peace; worn for pilgrimage, such as Ihram garments in Islam.",
  },
  Gray: {
    western: "Neutrality, corporate restraint, sophistication, a background color by design.",
    eastAsian: "Reads as understated and modest; common in minimalist design traditions.",
    southAsian: "Carries little independent symbolism; typically a practical, neutral choice.",
    middleEastern: "Neutral and modern, without strong traditional associations.",
  },
};

/* ---------------------------- harmony generation ---------------------------- */
const HARMONY_TYPES = [
  { id: "complementary", label: "harmony.complementary" },
  { id: "splitComplementary", label: "harmony.splitComplementary" },
  { id: "analogous", label: "harmony.analogous" },
  { id: "triadic", label: "harmony.triadic" },
  { id: "tetradic", label: "harmony.tetradic" },
  { id: "square", label: "harmony.square" },
  { id: "monochromatic", label: "harmony.monochromatic" },
  { id: "shades", label: "harmony.shades" },
  { id: "tints", label: "harmony.tints" },
  { id: "tones", label: "harmony.tones" },
];

function harmonyOffsets(type) {
  switch (type) {
    case "complementary": return [0, 180];
    case "splitComplementary": return [0, 150, 210];
    case "analogous": return [-30, 0, 30];
    case "triadic": return [0, 120, 240];
    case "tetradic": return [0, 60, 180, 240];
    case "square": return [0, 90, 180, 270];
    default: return [0];
  }
}

function generateHarmonyPalette(baseHex, type, count = 5) {
  const { h, s, l } = rgbToHsl(hexToRgb(baseHex));
  if (type === "monochromatic") {
    const out = [];
    for (let i = 0; i < count; i++) {
      const ll = clamp(12 + i * (72 / Math.max(1, count - 1)), 8, 92);
      out.push(rgbToHex(hslToRgb({ h, s, l: ll })));
    }
    return out;
  }
  if (type === "shades") {
    const out = [];
    for (let i = 0; i < count; i++) out.push(rgbToHex(hslToRgb({ h, s, l: clamp(l - i * (l / count) * 1.35, 6, 100) })));
    return out;
  }
  if (type === "tints") {
    const out = [];
    for (let i = 0; i < count; i++) out.push(rgbToHex(hslToRgb({ h, s: clamp(s - i * 5, 8, 100), l: clamp(l + i * ((96 - l) / count), 0, 97) })));
    return out;
  }
  if (type === "tones") {
    const out = [];
    for (let i = 0; i < count; i++) out.push(rgbToHex(hslToRgb({ h, s: clamp(s - i * (s / count), 4, 100), l })));
    return out;
  }
  const offsets = harmonyOffsets(type);
  const hues = offsets.map((o) => ((h + o) % 360 + 360) % 360);
  const out = hues.map((hh) => rgbToHex(hslToRgb({ h: hh, s, l })));
  let i = 0;
  while (out.length < count) {
    const hh = hues[i % hues.length];
    const variant = out.length % 2 === 0
      ? hslToRgb({ h: hh, s: clamp(s - 18, 8, 100), l: clamp(l + 24, 0, 94) })
      : hslToRgb({ h: hh, s: clamp(s + 5, 0, 100), l: clamp(l - 24, 6, 100) });
    out.push(rgbToHex(variant));
    i++;
  }
  return out.slice(0, count);
}

/* ---------------------------- extraction (canvas) ---------------------------- */
function extractColorsFromImageData(imageData, maxColors = 6) {
  const data = imageData.data;
  const buckets = new Map();
  const quant = 24;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 125) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = `${Math.round(r / quant)},${Math.round(g / quant)},${Math.round(b / quant)}`;
    const e = buckets.get(key);
    if (e) { e.count++; e.r += r; e.g += g; e.b += b; }
    else buckets.set(key, { count: 1, r, g, b });
  }
  const arr = Array.from(buckets.values()).map((e) => ({ r: e.r / e.count, g: e.g / e.count, b: e.b / e.count, count: e.count }));
  arr.sort((a, b) => b.count - a.count);
  const picked = [];
  const minDist = 40;
  for (const c of arr) {
    if (picked.length >= maxColors) break;
    const tooClose = picked.some((p) => Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b) < minDist);
    if (!tooClose) picked.push(c);
  }
  let i = 0;
  while (picked.length < maxColors && i < arr.length) {
    if (!picked.includes(arr[i])) picked.push(arr[i]);
    i++;
  }
  return picked.slice(0, maxColors).map((c) => rgbToHex({ r: c.r, g: c.g, b: c.b }));
}

/* Perceptual extraction: bucket pixels for speed, convert bucket centers to CIE Lab,
   then run k-means clustering in Lab space (k-means++ seeding, weighted by pixel count).
   Clustering in a perceptually uniform space groups visually-similar tones together
   even when they land far apart numerically in raw sRGB, closer to how a human
   would group "the blues" or "the greens" in an image. */
function kmeansLab(points, k, maxIter = 10) {
  if (points.length <= k) return points.map((p) => ({ l: p.l, a: p.a, b: p.b, weight: p.weight }));
  const dist2 = (p, c) => (p.l - c.l) ** 2 + (p.a - c.a) ** 2 + (p.b - c.b) ** 2;

  const centroids = [points[Math.floor(Math.random() * points.length)]];
  while (centroids.length < k) {
    let bestPt = points[0], bestD = -1;
    for (const p of points) {
      let minD = Infinity;
      for (const c of centroids) minD = Math.min(minD, dist2(p, c));
      if (minD > bestD) { bestD = minD; bestPt = p; }
    }
    centroids.push({ l: bestPt.l, a: bestPt.a, b: bestPt.b });
  }

  let assignments = new Array(points.length).fill(-1);
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      let minD = Infinity, minIdx = 0;
      for (let c = 0; c < centroids.length; c++) {
        const d = dist2(points[i], centroids[c]);
        if (d < minD) { minD = d; minIdx = c; }
      }
      if (assignments[i] !== minIdx) { changed = true; assignments[i] = minIdx; }
    }
    const sums = centroids.map(() => ({ l: 0, a: 0, b: 0, w: 0 }));
    for (let i = 0; i < points.length; i++) {
      const s = sums[assignments[i]], w = points[i].weight || 1;
      s.l += points[i].l * w; s.a += points[i].a * w; s.b += points[i].b * w; s.w += w;
    }
    for (let c = 0; c < centroids.length; c++) if (sums[c].w > 0) centroids[c] = { l: sums[c].l / sums[c].w, a: sums[c].a / sums[c].w, b: sums[c].b / sums[c].w };
    if (!changed) break;
  }

  const weights = centroids.map(() => 0);
  for (let i = 0; i < points.length; i++) if (assignments[i] >= 0) weights[assignments[i]] += points[i].weight || 1;
  return centroids.map((c, i) => ({ ...c, weight: weights[i] }));
}

function extractColorsKMeans(imageData, maxColors = 6) {
  const data = imageData.data;
  const buckets = new Map();
  const quant = 16;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 125) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const key = `${Math.round(r / quant)},${Math.round(g / quant)},${Math.round(b / quant)}`;
    const e = buckets.get(key);
    if (e) { e.count++; e.r += r; e.g += g; e.b += b; }
    else buckets.set(key, { count: 1, r, g, b });
  }
  const labPoints = Array.from(buckets.values()).map((e) => {
    const lab = hexToLab(rgbToHex({ r: e.r / e.count, g: e.g / e.count, b: e.b / e.count }));
    return { l: lab.l, a: lab.a, b: lab.b, weight: e.count };
  });
  if (labPoints.length === 0) return [];
  const k = Math.min(maxColors, labPoints.length);
  const clusters = kmeansLab(labPoints, k).sort((a, b) => b.weight - a.weight);
  return clusters.map((c) => labToHex({ l: c.l, a: c.a, b: c.b }));
}

/* ---------------------------- export formatting ---------------------------- */
function paletteToCss(colors) {
  return `:root {\n${colors.map((c, i) => `  --verynie-${i + 1}: ${c};`).join("\n")}\n}`;
}
function paletteToScss(colors) {
  return colors.map((c, i) => `$verynie-${i + 1}: ${c};`).join("\n");
}
function paletteToTailwind(colors) {
  const obj = colors.map((c, i) => `        verynie${i + 1}: "${c}",`).join("\n");
  return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${obj}\n      },\n    },\n  },\n};`;
}
function paletteToJson(colors) {
  return JSON.stringify({ palette: colors.map((c) => ({ hex: c, ...rgbToHsl(hexToRgb(c)) })) }, null, 2);
}
function paletteToDesignTokens(colors) {
  const obj = { color: {} };
  colors.forEach((c, i) => { obj.color[`verynie-${i + 1}`] = { "$value": c, "$type": "color" }; });
  return JSON.stringify(obj, null, 2);
}
function paletteToGpl(colors, name = "Verynie Export") {
  const lines = [`GIMP Palette`, `Name: ${name}`, `Columns: 4`, `#`];
  colors.forEach((c, i) => {
    const { r, g, b } = hexToRgb(c);
    lines.push(`${String(Math.round(r)).padStart(3)} ${String(Math.round(g)).padStart(3)} ${String(Math.round(b)).padStart(3)}\tColor ${i + 1}`);
  });
  return lines.join("\n");
}
function paletteToSwift(colors) {
  const lines = ["import UIKit", "", "extension UIColor {"];
  colors.forEach((c, i) => {
    const { r, g, b } = hexToRgb(c);
    lines.push(`    static let verynie${i + 1} = UIColor(red: ${(r / 255).toFixed(3)}, green: ${(g / 255).toFixed(3)}, blue: ${(b / 255).toFixed(3)}, alpha: 1.0) // ${c}`);
  });
  lines.push("}");
  return lines.join("\n");
}
function paletteToAndroidXml(colors) {
  const lines = ['<?xml version="1.0" encoding="utf-8"?>', "<resources>"];
  colors.forEach((c, i) => lines.push(`    <color name="verynie_${i + 1}">${c}</color>`));
  lines.push("</resources>");
  return lines.join("\n");
}
/* Best-effort encoder for Adobe's published ASE (Adobe Swatch Exchange) binary format:
   4-byte "ASEF" signature, u16 version major/minor, u32 block count, then one
   color-entry block per swatch (u16 name length incl. null, UTF-16BE name,
   4-byte color model "RGB ", 3x float32 0-1, u16 color type). Big-endian throughout. */
function buildAseBuffer(colors) {
  const toUtf16BE = (str) => {
    const bytes = [];
    for (let i = 0; i < str.length; i++) { const code = str.charCodeAt(i); bytes.push((code >> 8) & 0xff, code & 0xff); }
    bytes.push(0, 0);
    return bytes;
  };
  const blocks = colors.map((hex, i) => {
    const nameBytes = toUtf16BE(`Verynie ${i + 1}`);
    const rgb = hexToRgb(hex);
    return { nameBytes, nameUnits: nameBytes.length / 2, r: rgb.r / 255, g: rgb.g / 255, b: rgb.b / 255 };
  });
  let totalSize = 4 + 2 + 2 + 4;
  const dataLens = blocks.map((b) => 2 + b.nameBytes.length + 4 + 12 + 2);
  dataLens.forEach((len) => { totalSize += 2 + 4 + len; });

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  let o = 0;
  [0x41, 0x53, 0x45, 0x46].forEach((byte) => view.setUint8(o++, byte)); // "ASEF"
  view.setUint16(o, 1, false); o += 2;
  view.setUint16(o, 0, false); o += 2;
  view.setUint32(o, blocks.length, false); o += 4;

  blocks.forEach((b, i) => {
    view.setUint16(o, 0x0001, false); o += 2;
    view.setUint32(o, dataLens[i], false); o += 4;
    view.setUint16(o, b.nameUnits, false); o += 2;
    b.nameBytes.forEach((byte) => view.setUint8(o++, byte));
    [0x52, 0x47, 0x42, 0x20].forEach((byte) => view.setUint8(o++, byte)); // "RGB "
    view.setFloat32(o, b.r, false); o += 4;
    view.setFloat32(o, b.g, false); o += 4;
    view.setFloat32(o, b.b, false); o += 4;
    view.setUint16(o, 2, false); o += 2; // color type: normal
  });
  return buffer;
}
async function downloadAse(colors, filename) {
  try {
    if (isTauri()) {
      let bytes;
      try {
        bytes = await buildAseFileNative(colors);
      } catch (e) {
        bytes = new Uint8Array(buildAseBuffer(colors)); // native call failed, fall back to the JS encoder rather than failing the export outright
      }
      const saved = await saveBinaryFileNative(filename, bytes);
      if (saved) return true;
      // user cancelled, don't also fall through to a Blob download
      return false;
    }
    const buffer = buildAseBuffer(colors);
    const blob = new Blob([buffer], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (e) { return false; }
}
function downloadPaletteImage(colors, filename, swatchSize = 220) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = swatchSize * colors.length;
    canvas.height = swatchSize;
    const ctx = canvas.getContext("2d");
    colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * swatchSize, 0, swatchSize, swatchSize); });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      if (isTauri()) {
        const buf = new Uint8Array(await blob.arrayBuffer());
        const saved = await saveBinaryFileNative(filename, buf);
        if (saved) return;
        // user cancelled, leave it there, no fallback needed
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }, "image/png");
    return true;
  } catch (e) { return false; }
}
/* ============================== brand logo ============================== */
// The raster export of the Verynie mark: favicon, and the asset the asset
// library can add on demand. The UI itself draws the mark as inline SVG
// (BrandMark) so it recolors with the active theme; this file is only for
// places that need a bitmap. Source: verynie.svg in the repo root, which is
// also what src-tauri/icons is generated from.
const APP_LOGO_SRC = "/logo.png";

/* ============================== theme context ============================== */
const ThemeCtx = createContext(THEMES.dark);
const useT = () => useContext(ThemeCtx);
const ModeCtx = createContext("dark");
const useMode = () => useContext(ModeCtx);

const FONT_DISPLAY = "'Bricolage Grotesque', 'IBM Plex Sans', 'Vazirmatn', sans-serif";
const FONT_BODY = "'IBM Plex Sans', 'Vazirmatn', sans-serif";
const FONT_MONO = "'IBM Plex Mono', monospace";

/* ============================== toast system ============================== */
const ToastCtx = createContext({ push: () => {} });
type PillProps = { children?: React.ReactNode; tone?: string; icon?: any };

type SelectProps = { value?: any; onChange?: any; options?: any; style?: React.CSSProperties };

function ToastStack({ toasts, onDismiss }: { toasts?: any; onDismiss?: any }) {
  const t = useT();
  return (
    <div className="fixed bottom-24 right-5 z-[80] flex flex-col gap-2 items-end pointer-events-none">
      {toasts.map((tst) => (
        <div
          key={tst.id}
          className="pointer-events-auto flex items-center gap-2 px-3.5 py-2.5 rounded-lg shadow-lg text-sm animate-[fadeIn_.15s_ease-out]"
          style={{ background: t.surface2, border: `1px solid ${t.border}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        >
          {tst.icon === "check" ? <Check size={15} style={{ color: t.success }} /> : <Info size={15} style={{ color: t.accent }} />}
          <span>{tst.message}</span>
        </div>
      ))}
    </div>
  );
}

/* ============================== small primitives ============================== */

/**
 * Props for the shared primitives below. Every one of them is written so it can
 * be left out: a bare `<Btn>` or `<Panel>` has to be valid, which is what the
 * call sites across the tabs already assume. Handlers stay `any` because they
 * are forwarded straight into DOM events and their signatures vary per use.
 */
type BtnProps = {
  children?: React.ReactNode;
  variant?: "primary" | "outline" | "subtle" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  onClick?: any;
  icon?: any;
  style?: React.CSSProperties;
  disabled?: boolean;
  title?: string;
  full?: boolean;
};

type IconBtnProps = {
  icon?: any;
  onClick?: any;
  title?: string;
  active?: boolean;
  size?: number;
  danger?: boolean;
  style?: React.CSSProperties;
  disabled?: boolean;
};

type PanelProps = {
  title?: React.ReactNode;
  eyebrow?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  noPad?: boolean;
};

type EmptyStateProps = {
  icon?: any;
  title?: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
};

function Btn({ children, variant = "subtle", size = "md", onClick, icon: Icon, style, disabled, title, full }: BtnProps) {
  const t = useT();
  const sizes = { sm: "px-2.5 py-1.5 text-xs gap-1.5", md: "px-3.5 py-2 text-sm gap-2", lg: "px-5 py-2.5 text-sm gap-2" };
  const base = {
    primary: { background: t.accent, color: t.onAccent, border: `1px solid ${t.accent}` },
    outline: { background: "transparent", color: t.textPrimary, border: `1px solid ${t.border}` },
    subtle: { background: t.surface2, color: t.textPrimary, border: `1px solid ${t.borderSoft}` },
    ghost: { background: "transparent", color: t.textSecondary, border: "1px solid transparent" },
    danger: { background: "transparent", color: t.danger, border: `1px solid ${t.danger}55` },
  }[variant];
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-all duration-100 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed ${sizes[size]} ${full ? "w-full" : ""}`}
      style={{ fontFamily: FONT_BODY, letterSpacing: "0.01em", ...base, ...style }}
      onMouseEnter={(e) => { if (!disabled && variant !== "primary") e.currentTarget.style.background = t.surfaceHover; }}
      onMouseLeave={(e) => { if (!disabled) e.currentTarget.style.background = base.background; }}
    >
      {Icon ? <Icon size={size === "sm" ? 13 : 15} strokeWidth={2.25} /> : null}
      {children}
    </button>
  );
}

function IconBtn({ icon: Icon, onClick, title, active, size = 32, danger, style, disabled }: IconBtnProps) {
  const t = useT();
  const [hover, setHover] = useState(false);
  return (
    <button
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="inline-flex items-center justify-center rounded-lg transition-colors duration-100 active:scale-[0.94] disabled:opacity-35 disabled:cursor-not-allowed disabled:active:scale-100"
      style={{
        width: size, height: size,
        background: active ? `${t.accent}22` : hover ? t.surfaceHover : "transparent",
        color: danger ? t.danger : active ? t.accent : t.textSecondary,
        ...style,
      }}
    >
      <Icon size={16} strokeWidth={2.1} />
    </button>
  );
}

function Swatch({ hex, size = 40, selected, onClick, rounded = "rounded-xl", children, title }) {
  const t = useT();
  return (
    <button
      onClick={onClick}
      title={title || hex}
      aria-label={title || `Color ${hex}`}
      className={`relative shrink-0 ${rounded} transition-transform duration-100 hover:-translate-y-0.5`}
      style={{
        width: size, height: size, background: hex,
        border: selected ? `2px solid ${t.textPrimary}` : `1px solid rgba(0,0,0,0.12)`,
        boxShadow: selected ? `0 0 0 2px ${t.canvas}, 0 0 0 4px ${t.accent}` : "0 1px 2px rgba(0,0,0,0.15)",
      }}
    >
      {children}
    </button>
  );
}

function Panel({ title, eyebrow, action, children, style, noPad }: PanelProps) {
  const t = useT();
  return (
    <div className="rounded-2xl" style={{ background: t.surface, border: `1px solid ${t.border}`, ...style }}>
      {(title || action) && (
        <div className="flex items-center justify-between px-5 pt-4 pb-3" style={{ borderBottom: `1px solid ${t.borderSoft}` }}>
          <div>
            {eyebrow && <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{eyebrow}</div>}
            {title && <h3 className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{title}</h3>}
          </div>
          {action}
        </div>
      )}
      <div className={noPad ? "" : "p-5"}>{children}</div>
    </div>
  );
}

function CopyRow({ label, value, mono = true }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { copyToClipboard(value); setCopied(true); setTimeout(() => setCopied(false), 1100); }}
      className="group flex items-center justify-between w-full px-3 py-2 rounded-lg transition-colors"
      style={{ background: t.surface2 }}
      onMouseEnter={(e) => (e.currentTarget.style.background = t.surfaceHover)}
      onMouseLeave={(e) => (e.currentTarget.style.background = t.surface2)}
    >
      <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{label}</span>
      <span className="flex items-center gap-2">
        <span className="text-[12.5px]" style={{ color: t.textPrimary, fontFamily: mono ? FONT_MONO : FONT_BODY }}>{value}</span>
        {copied ? <Check size={13} style={{ color: t.success }} /> : <Copy size={13} style={{ color: t.textTertiary }} className="opacity-0 group-hover:opacity-100 transition-opacity" />}
      </span>
    </button>
  );
}

function ScoreBar({ label, value }) {
  const t = useT();
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[12px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{label}</span>
        <span className="text-[12px] font-medium" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{value}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: t.surface2 }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${value}%`, background: `linear-gradient(90deg, ${t.primary}, ${t.accent})` }} />
      </div>
    </div>
  );
}

/* Labelled on/off switch row, used for preferences like close-to-tray and
   the exclusive startup options (SettingsModal) and full-res extraction. */
function ToggleRow({ label, hint, checked, onChange, disabled = false }) {
  const t = useT();
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="w-full flex items-center justify-between gap-4 py-3 text-left disabled:opacity-40 disabled:cursor-not-allowed"
      style={{ background: "transparent", border: "none", fontFamily: FONT_BODY }}
    >
      <span>
        <span className="block text-[13px] font-medium" style={{ color: t.textPrimary }}>{label}</span>
        {hint && <span className="block text-[11.5px] leading-snug mt-0.5" style={{ color: t.textTertiary }}>{hint}</span>}
      </span>
      <span
        className="relative shrink-0 w-9 h-[22px] rounded-full transition-colors duration-150"
        style={{ background: checked ? t.accent : hover ? t.border : t.surfaceHover, border: `1px solid ${checked ? t.accent : t.border}` }}
      >
        <span
          className="absolute top-[2px] w-4 h-4 rounded-full transition-all duration-150"
          style={{ left: checked ? "16px" : "2px", background: checked ? t.onAccent : t.textTertiary }}
        />
      </span>
    </button>
  );
}

function Pill({ children, tone = "default", icon: Icon }: PillProps) {
  const t = useT();
  const colors = {
    default: { bg: t.surface2, fg: t.textSecondary },
    accent: { bg: `${t.accent}1E`, fg: t.accent },
    success: { bg: `${t.success}1E`, fg: t.success },
    warning: { bg: `${t.warning}1E`, fg: t.warning },
    danger: { bg: `${t.danger}1E`, fg: t.danger },
  }[tone];
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium" style={{ background: colors.bg, color: colors.fg, fontFamily: FONT_BODY }}>
      {Icon && <Icon size={11} />}
      {children}
    </span>
  );
}

function SegButton({ options, value, onChange, size = "sm" }) {
  const t = useT();
  return (
    <div className="inline-flex p-0.5 rounded-lg" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={`rounded-md font-medium transition-colors ${size === "sm" ? "px-2.5 py-1 text-[11.5px]" : "px-3.5 py-1.5 text-sm"}`}
          style={{
            background: value === opt.id ? t.surface : "transparent",
            color: value === opt.id ? t.textPrimary : t.textTertiary,
            boxShadow: value === opt.id ? "0 1px 2px rgba(0,0,0,0.12)" : "none",
            fontFamily: FONT_BODY,
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Select({ value, onChange, options, style }: SelectProps) {
  const t = useT();
  const ref = useRef<HTMLSelectElement | null>(null);
  // Chromium restores form state on reload, and a restored value lands on the
  // DOM node rather than in React state. That leaves the control showing a
  // selection from an earlier session that the app knows nothing about, so
  // re-assert the real value whenever it changes.
  useEffect(() => {
    if (ref.current && typeof value === "string" && ref.current.value !== value) {
      ref.current.value = value;
    }
  }, [value]);
  return (
    <select
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete="off"
      className="rounded-lg px-3 py-2 text-[13px] outline-none appearance-none cursor-pointer"
      style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY, ...style }}
    >
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

/* ============================== color picker ==============================
   One picker, used everywhere a color can be chosen.

   It is deliberately not the browser's <input type="color">. The native
   control hands the whole interaction to the operating system, and on all
   three platforms the dialog disappears the instant you press down on the
   swatch, so a drag that begins inside it dismisses the thing you are using.
   This one stays open until there is a real click somewhere outside it. A
   drag that starts inside never closes it. Every input lives in the same
   panel, so hex, RGB and HSL can be typed without reopening anything.
   ======================================================================== */

/* Recently used colors, shared across every picker in the session. */
const RECENT_COLORS = [];
function rememberColor(hex) {
  const clean = normalizeHex(hex);
  if (!clean) return;
  const at = RECENT_COLORS.indexOf(clean);
  if (at !== -1) RECENT_COLORS.splice(at, 1);
  RECENT_COLORS.unshift(clean);
  if (RECENT_COLORS.length > 10) RECENT_COLORS.length = 10;
}

function ColorPickerPopover({ value, onChange, onCommit, onClose, swatches = [], allowAlphaNote = false }) {
  const t = useT();
  const { tr } = useI18n();
  const popRef = useRef(null);
  const squareRef = useRef(null);
  const hueRef = useRef(null);
  const dragMode = useRef(null);
  const [recentTick, setRecentTick] = useState(0);

  const safe = isValidHex(value) ? normalizeHex(value) : "#888888";
  const [hsv, setHsv] = useState(() => rgbToHsv(hexToRgb(safe)));
  const [hexField, setHexField] = useState(safe);

  // Only re-sync from the outside value when no drag is in flight, otherwise
  // a parent that echoes the color straight back would fight the thumb.
  useEffect(() => {
    if (dragMode.current) return;
    setHsv(rgbToHsv(hexToRgb(safe)));
    setHexField(safe);
  }, [safe]);

  const emit = (nextHsv, commit = false) => {
    const hex = hsvToHex({ h: nextHsv.h, s: nextHsv.s, v: nextHsv.v });
    setHsv(nextHsv);
    setHexField(hex);
    onChange(hex);
    if (commit) { rememberColor(hex); setRecentTick((n) => n + 1); onCommit && onCommit(hex); }
  };

  const svFromEvent = (e) => {
    const rect = squareRef.current.getBoundingClientRect();
    const s = clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
    const v = clamp(100 - ((e.clientY - rect.top) / rect.height) * 100, 0, 100);
    emit({ ...hsv, s, v });
  };
  const hueFromEvent = (e) => {
    const rect = hueRef.current.getBoundingClientRect();
    const h = clamp(((e.clientX - rect.left) / rect.width) * 360, 0, 360);
    emit({ ...hsv, h });
  };

  const startDrag = (mode) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragMode.current = mode;
    const target = mode === "sv" ? squareRef.current : hueRef.current;
    try { target.setPointerCapture(e.pointerId); } catch (err) {}
    if (mode === "sv") svFromEvent(e); else hueFromEvent(e);
  };
  const moveDrag = (mode) => (e) => {
    if (dragMode.current !== mode) return;
    if (mode === "sv") svFromEvent(e); else hueFromEvent(e);
  };
  const endDrag = () => {
    if (!dragMode.current) return;
    dragMode.current = null;
    const hex = hsvToHex({ h: hsv.h, s: hsv.s, v: hsv.v });
    rememberColor(hex);
    setRecentTick((n) => n + 1);
    onCommit && onCommit(hex);
  };

  const hueColor = hsvToHex({ h: hsv.h, s: 100, v: 100 });
  const rgb = hexToRgb(safe);
  const hsl = hexToHsl(safe);

  const numberField = (label, val, onSet, max) => (
    <div className="flex-1 min-w-0">
      <div className="text-[9.5px] uppercase tracking-wide mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{label}</div>
      <input
        type="number" value={Math.round(val)} min={0} max={max}
        onChange={(e) => onSet(clamp(Number(e.target.value), 0, max))}
        className="w-full px-1.5 py-1 rounded-md text-[11px] outline-none"
        style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
      />
    </div>
  );

  return (
    <div
      ref={popRef}
      onPointerDownCapture={(e) => e.stopPropagation()}
      className="fixed z-[120] rounded-2xl p-3.5 shadow-2xl"
      style={{
        background: t.surface, border: `1px solid ${t.border}`, width: 272,
        boxShadow: "0 18px 44px rgba(0,0,0,0.45)",
      }}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl shrink-0" style={{ background: safe, border: `1px solid ${t.borderSoft}` }} />
        <div className="flex-1 min-w-0">
          <input
            value={hexField}
            onChange={(e) => {
              setHexField(e.target.value);
              const n = kitNormalizeHex(e.target.value);
              if (n) { setHsv(rgbToHsv(kitHexToRgb(n))); onChange(n); }
            }}
            onBlur={() => { const n = kitNormalizeHex(hexField); if (n) { rememberColor(n); setRecentTick((v) => v + 1); onCommit && onCommit(n); } else setHexField(safe); }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="w-full px-2 py-1.5 rounded-lg text-[13px] outline-none"
            style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
          />
          <div className="text-[10.5px] mt-1 truncate" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{colorDisplayName(safe)}</div>
        </div>
        <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="p-1.5 rounded-lg shrink-0" style={{ background: t.surface2 }} title="Close">
          <X size={13} style={{ color: t.textTertiary }} />
        </button>
      </div>

      <div
        ref={squareRef}
        onPointerDown={startDrag("sv")}
        onPointerMove={moveDrag("sv")}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="rounded-xl mb-2.5 relative touch-none cursor-crosshair"
        style={{
          height: 132,
          background: `linear-gradient(to top, #000, rgba(0,0,0,0)), linear-gradient(to right, #FFF, ${hueColor})`,
          border: `1px solid ${t.borderSoft}`,
        }}
      >
        <div
          className="absolute w-3.5 h-3.5 rounded-full pointer-events-none"
          style={{
            left: `calc(${hsv.s}% - 7px)`,
            top: `calc(${100 - hsv.v}% - 7px)`,
            border: "2px solid #FFFFFF",
            boxShadow: "0 0 0 1px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(0,0,0,0.35)",
            background: safe,
          }}
        />
      </div>

      <div
        ref={hueRef}
        onPointerDown={startDrag("hue")}
        onPointerMove={moveDrag("hue")}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="rounded-full mb-3 relative touch-none cursor-ew-resize"
        style={{
          height: 14,
          background: "linear-gradient(90deg, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)",
          border: `1px solid ${t.borderSoft}`,
        }}
      >
        <div
          className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full pointer-events-none"
          style={{ left: `calc(${(hsv.h / 360) * 100}% - 8px)`, background: hueColor, border: "2px solid #FFFFFF", boxShadow: "0 0 0 1px rgba(0,0,0,0.5)" }}
        />
      </div>

      <div className="flex gap-2 mb-2">
        {numberField("R", rgb.r, (v) => { const hex = rgbToHex({ r: v, g: rgb.g, b: rgb.b }); setHsv(rgbToHsv({ r: v, g: rgb.g, b: rgb.b })); setHexField(hex); onChange(hex); }, 255)}
        {numberField("G", rgb.g, (v) => { const hex = rgbToHex({ r: rgb.r, g: v, b: rgb.b }); setHsv(rgbToHsv({ r: rgb.r, g: v, b: rgb.b })); setHexField(hex); onChange(hex); }, 255)}
        {numberField("B", rgb.b, (v) => { const hex = rgbToHex({ r: rgb.r, g: rgb.g, b: v }); setHsv(rgbToHsv({ r: rgb.r, g: rgb.g, b: v })); setHexField(hex); onChange(hex); }, 255)}
      </div>
      <div className="flex gap-2 mb-3">
        {numberField("H", hsl.h, (v) => { const hex = hslToHex({ h: v, s: hsl.s, l: hsl.l }); setHsv(rgbToHsv(hexToRgb(hex))); setHexField(hex); onChange(hex); }, 360)}
        {numberField("S", hsl.s, (v) => { const hex = hslToHex({ h: hsl.h, s: v, l: hsl.l }); setHsv(rgbToHsv(hexToRgb(hex))); setHexField(hex); onChange(hex); }, 100)}
        {numberField("L", hsl.l, (v) => { const hex = hslToHex({ h: hsl.h, s: hsl.s, l: v }); setHsv(rgbToHsv(hexToRgb(hex))); setHexField(hex); onChange(hex); }, 100)}
      </div>

      {allowAlphaNote && (
        <p className="text-[10px] mb-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          Transparency is set per stop in the gradient editor, not here.
        </p>
      )}

      {swatches.length > 0 && (
        <>
          <div className="text-[9.5px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dock.activePalette")}</div>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {swatches.slice(0, 14).map((hex, i) => (
              <button
                key={`${hex}-${i}`} title={hex}
                onClick={() => { setHsv(rgbToHsv(hexToRgb(hex))); setHexField(hex); onChange(hex); rememberColor(hex); setRecentTick((v) => v + 1); onCommit && onCommit(hex); }}
                className="w-6 h-6 rounded-md"
                style={{ background: hex, border: safe === hex ? `2px solid ${t.accent}` : `1px solid ${t.borderSoft}` }}
              />
            ))}
          </div>
        </>
      )}

      {RECENT_COLORS.length > 0 && (
        <>
          <div className="text-[9.5px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("picker.recent")}</div>
          <div className="flex flex-wrap gap-1.5" key={recentTick}>
            {RECENT_COLORS.map((hex, i) => (
              <button
                key={`${hex}-${i}`} title={hex}
                onClick={() => { setHsv(rgbToHsv(hexToRgb(hex))); setHexField(hex); onChange(hex); rememberColor(hex); setRecentTick((v) => v + 1); onCommit && onCommit(hex); }}
                className="w-6 h-6 rounded-md"
                style={{ background: hex, border: `1px solid ${t.borderSoft}` }}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The picker trigger plus its popover. Drop this in wherever a color is
 * chosen. `onCommit` fires once at the end of an interaction, which is what
 * history entries and undo steps should be built on.
 */
type AdvancedColorPickerProps = {
  value: string;
  onChange?: any;
  onCommit?: any;
  swatches?: string[];
  size?: number;
  rounded?: string;
  title?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
  showLabel?: boolean;
  label?: React.ReactNode;
};

function AdvancedColorPicker({
  value, onChange, onCommit, swatches, size = 36, rounded = "rounded-xl",
  title, disabled = false, style, showLabel = false, label,
}: AdvancedColorPickerProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const anchorRef = useRef(null);

  const safe = isValidHex(value) ? normalizeHex(value) : "#888888";

  const openAt = () => {
    const rect = anchorRef.current && anchorRef.current.getBoundingClientRect();
    const width = 272;
    const height = 430;
    let x = rect ? rect.right + 10 : 60;
    let y = rect ? rect.top : 80;
    if (x + width > window.innerWidth - 12) x = Math.max(12, (rect ? rect.left : 60) - width - 10);
    if (y + height > window.innerHeight - 12) y = Math.max(12, window.innerHeight - height - 12);
    setPos({ x, y });
    setOpen(true);
  };

  // Close on an outside press only. Anything inside the popover or on its own
  // trigger is ignored, so dragging the saturation square, moving the hue
  // thumb, or typing in a field never dismisses it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      const pop = document.getElementById("verynie-color-popover");
      if (pop && pop.contains(e.target)) return;
      if (anchorRef.current && anchorRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        disabled={disabled}
        onClick={(e) => { e.stopPropagation(); open ? setOpen(false) : openAt(); }}
        title={title || value}
        className={`shrink-0 ${rounded}`}
        style={{
          width: size, height: size, background: safe,
          border: open ? `2px solid ${t.accent}` : `1px solid ${t.borderSoft}`,
          cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1,
          ...style,
        }}
      >
        {showLabel && (
          <span className="text-[10px]" style={{ color: readableOn(safe), fontFamily: FONT_MONO }}>{label}</span>
        )}
      </button>
      {open && pos && (
        <div id="verynie-color-popover" style={{ position: "fixed", left: pos.x, top: pos.y, zIndex: 120 }}>
          <ColorPickerPopover
            value={safe}
            onChange={onChange}
            onCommit={onCommit}
            onClose={() => setOpen(false)}
            swatches={swatches || []}
          />
        </div>
      )}
    </>
  );
}

function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
  const t = useT();
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4" style={{ background: t.surface2 }}>
        <Icon size={20} style={{ color: t.textTertiary }} />
      </div>
      <h4 className="text-[15px] font-semibold mb-1.5" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{title}</h4>
      <p className="text-[13px] max-w-xs mb-5 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{body}</p>
      {action}
    </div>
  );
}

/* ============================== error boundary ============================== */
function ErrorFallback({ message, onReset }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <div className="max-w-lg mx-auto px-8 py-16 text-center">
      <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 mx-auto" style={{ background: `${t.danger}1A` }}>
        <AlertTriangle size={20} style={{ color: t.danger }} />
      </div>
      <h3 className="text-[16px] font-semibold mb-1.5" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("error.title")}</h3>
      <p className="text-[12.5px] mb-1.5 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {tr("error.body")}
      </p>
      {message && <p className="text-[11px] mb-5 px-3 py-2 rounded-lg inline-block" style={{ color: t.textTertiary, fontFamily: FONT_MONO, background: t.surface2 }}>{message}</p>}
      <div>
        <Btn variant="subtle" icon={RefreshCw} onClick={onReset}>{tr("error.tryAgain")}</Btn>
      </div>
    </div>
  );
}

type TabErrorBoundaryProps = { children?: React.ReactNode; resetKey?: string };
type TabErrorBoundaryState = { error: Error | null };

class TabErrorBoundary extends React.Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  constructor(props: TabErrorBoundaryProps) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (this.state.error) {
      return <ErrorFallback message={this.state.error.message} onReset={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}

/* ============================== modal shell ============================== */
function ModalShell({ onClose, children, width = 560, align = "top" }) {
  const t = useT();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      className={`fixed inset-0 z-[90] flex ${align === "top" ? "items-start justify-center pt-[12vh]" : "items-center justify-center"} px-4`}
      style={{ background: "rgba(6,8,14,0.55)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-2xl overflow-hidden shadow-2xl animate-[fadeIn_.12s_ease-out]"
        style={{ maxWidth: width, background: t.surface, border: `1px solid ${t.border}` }}
      >
        {children}
      </div>
    </div>
  );
}

/* ============================== brand mark ============================== */
// The logo path is copied verbatim from verynie.svg in the repo root, which is
// also the source for public/logo.png and src-tauri/icons. Only the fill is
// swapped: it follows the applied theme's accent token, and the native tray
// icon is tinted from the same artwork (src-tauri/src/commands/tray.rs).
const LOGO_PATH = "M576.441,337.181c-12.324-17.252-27.216-32.987-43.052-46.676-43.17-37.314-94.402-64.466-137.018-102.414-19.352-17.232-37.218-37.278-46.007-61.669-16.736-46.447,6.886-107.656,53.992-126.422-7.642,3.044-22.823.011-31.174.08-12.027.099-24.051.333-36.074.682-72.557,2.104-145.716,16.885-208.664,54.461-50.648,30.234-93.368,75.096-116.42,129.439C3.01,205.91-3.016,229.427,1.578,252.048c7.133,35.127,37.91,60.353,69.266,77.65,86.918,47.947,189.079,57.183,284.69,83.799,14.658,4.081,29.448,8.701,42.045,17.244,12.597,8.543,22.89,21.645,24.682,36.773,1.698,14.342-4.348,28.593-12.574,40.457-13.567,19.567-32.842,34.018-53.323,45.679-12.598,7.173-54.889,18.002-54.027,36.288,0,9.116,16.099,13.948,32.89,17.193,39.714,6.025,80.396-1.615,118.232-13.796,37.143-11.959,73.399-28.773,102.476-54.822,29.077-26.049,50.475-62.206,53.034-101.188,2.368-36.078-11.256-70.37-32.527-100.146Z";

function BrandMark({ size = 26 }: { size?: number }) {
  const t = useT();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 609.235 609.235"
      role="img"
      aria-label="Verynie"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path d={LOGO_PATH} fill={t.accent} />
    </svg>
  );
}

/* ============================== app-level constants ============================== */
const DEFAULT_PALETTE = [
  { id: "c1", hex: "#3D32B8", locked: false },
  { id: "c2", hex: "#00C7C2", locked: false },
  { id: "c3", hex: "#7446E8", locked: false },
  { id: "c4", hex: "#1646A3", locked: false },
  { id: "c5", hex: "#111827", locked: false },
];

const STORAGE_KEY = "verynie:workspace";

const FLOATING_PANEL_KINDS = [
  { id: "notes", label: "panel.notes", icon: BookOpen },
  { id: "convert", label: "panel.convert", icon: RefreshCw },
  { id: "history", label: "panel.history", icon: RotateCcw },
];

const NAV_ITEMS = [
  { id: "overview", label: "nav.overview", icon: LayoutDashboard, desc: "nav.overview.desc", group: "core" },
  { id: "intelligence", label: "nav.intelligence", icon: Eye, desc: "nav.intelligence.desc", group: "core" },
  { id: "palette", label: "nav.palette", icon: Palette, desc: "nav.palette.desc", group: "core" },
  { id: "explorer", label: "nav.explorer", icon: Grid3x3, desc: "nav.explorer.desc", group: "core" },
  { id: "extract", label: "nav.extract", icon: Pipette, desc: "nav.extract.desc", group: "core" },
  { id: "brand", label: "nav.brand", icon: Target, desc: "nav.brand.desc", group: "design" },
  { id: "gradient", label: "nav.gradient", icon: Droplets, desc: "nav.gradient.desc", group: "design" },
  { id: "dataviz", label: "nav.dataviz", icon: BarChart3, desc: "nav.dataviz.desc", group: "design" },
  { id: "fonts", label: "nav.fonts", icon: Type, desc: "nav.fonts.desc", group: "design" },
  { id: "mockup", label: "nav.mockup", icon: Monitor, desc: "nav.mockup.desc", group: "design" },
  { id: "exportcenter", label: "nav.exportcenter", icon: FileDown, desc: "nav.exportcenter.desc", group: "design" },
  { id: "accessibility", label: "nav.accessibility", icon: Contrast, desc: "nav.accessibility.desc", group: "check" },
  { id: "similarity", label: "nav.similarity", icon: Ruler, desc: "nav.similarity.desc", group: "check" },
  { id: "labs", label: "nav.labs", icon: FlaskConical, desc: "nav.labs.desc", group: "check" },
  { id: "print", label: "nav.print", icon: Printer, desc: "nav.print.desc", group: "check" },
  { id: "health", label: "nav.health", icon: ShieldCheck, desc: "nav.health.desc", group: "check" },
  { id: "projects", label: "nav.projects", icon: Briefcase, desc: "nav.projects.desc", group: "organize" },
  { id: "assets", label: "nav.assets", icon: Images, desc: "nav.assets.desc", group: "organize" },
  { id: "history", label: "nav.history", icon: History, desc: "nav.history.desc", group: "organize" },
  { id: "ai", label: "nav.ai", icon: Sparkles, desc: "nav.ai.desc", group: "automate" },
  { id: "batch", label: "nav.batch", icon: Layers, desc: "nav.batch.desc", group: "automate" },
  { id: "workflows", label: "nav.workflows", icon: Workflow, desc: "nav.workflows.desc", group: "automate" },
  { id: "themestudio", label: "nav.themestudio", icon: Paintbrush, desc: "nav.themestudio.desc", group: "customize" },
  { id: "plugins", label: "nav.plugins", icon: Terminal, desc: "nav.plugins.desc", group: "customize" },
  { id: "psychology", label: "nav.psychology", icon: Globe, desc: "nav.psychology.desc", group: "learn" },
  { id: "learning", label: "nav.learning", icon: BookOpen, desc: "nav.learning.desc", group: "learn" },
];

/* Sidebar group taxonomy, shared by the nav rail and the Overview's
   "everything else" section, so there's only ever one mental model of
   where a tool lives. */
const NAV_GROUPS = [
  { id: "core", label: "group.core" },
  { id: "design", label: "group.design" },
  { id: "check", label: "group.check" },
  { id: "organize", label: "group.organize" },
  { id: "automate", label: "group.automate" },
  { id: "customize", label: "group.customize" },
  { id: "learn", label: "group.learn" },
  { id: "pinned", label: "group.pinned" },
];

const AI_SUGGESTIONS = [
  "ai.suggest.improve",
  "ai.suggest.premium",
  "ai.suggest.luxury",
  "ai.suggest.inaccessible",
  "ai.suggest.autumn",
  "ai.suggest.darkmode",
];

const CB_OPTIONS = [
  { id: "none", label: "cb.none" },
  { id: "protanopia", label: "cb.protanopia" },
  { id: "deuteranopia", label: "cb.deuteranopia" },
  { id: "tritanopia", label: "cb.tritanopia" },
  { id: "achromatopsia", label: "cb.achromatopsia" },
];

/* ============================== palette reducer ============================== */
function commitHistory(state, colors, label = "Edited palette") {
  const truncated = state.history.slice(0, state.historyIndex + 1);
  const newHistory = [...truncated, { colors, label, at: Date.now() }].slice(-60);
  return { colors, history: newHistory, historyIndex: newHistory.length - 1 };
}

function paletteReducer(state, action) {
  switch (action.type) {
    case "SET_LIVE":
      return { ...state, colors: action.colors };
    case "COMMIT":
      return commitHistory(state, action.colors, action.label || "Edited palette");
    case "TOGGLE_LOCK": {
      const target = state.colors.find((c) => c.id === action.id);
      const label = target ? `${target.locked ? "Unlocked" : "Locked"} ${colorDisplayName(target.hex)}` : "Toggled lock";
      return commitHistory(state, state.colors.map((c) => (c.id === action.id ? { ...c, locked: !c.locked } : c)), label);
    }
    case "SET_HEX":
      return commitHistory(state, state.colors.map((c) => (c.id === action.id ? { ...c, hex: action.hex } : c)), "Edited a color");
    case "ADD":
      if (state.colors.length >= 10) return state;
      return commitHistory(state, [...state.colors, { id: uid(), hex: action.hex || "#8892B0", locked: false }], "Added a swatch");
    case "REMOVE":
      if (state.colors.length <= 1) return state;
      return commitHistory(state, state.colors.filter((c) => c.id !== action.id), "Removed a swatch");
    case "REPLACE_ALL":
      if (!action.colors || action.colors.length === 0) return state;
      return commitHistory(state, action.colors.slice(0, 10).map((hex) => ({ id: uid(), hex, locked: false })), action.label || "Replaced palette");
    case "REORDER":
      return commitHistory(state, action.colors, "Reordered swatches");
    case "APPEND_MANY":
      return commitHistory(state, [...state.colors, ...action.colors.map((hex) => ({ id: uid(), hex, locked: false }))].slice(0, 10), `Added ${action.colors.length} color${action.colors.length === 1 ? "" : "s"}`);
    case "REGENERATE": {
      const unlocked = state.colors.filter((c) => !c.locked);
      const base = unlocked[0] || state.colors[0];
      const generated = generateHarmonyPalette(base ? base.hex : "#3D32B8", action.harmonyType, state.colors.length);
      let gi = 0;
      const next = state.colors.map((c) => (c.locked ? c : { ...c, hex: generated[gi++] || c.hex }));
      return commitHistory(state, next, `Regenerated · ${action.harmonyType}`);
    }
    case "SHUFFLE": {
      const next = state.colors.map((c) => (c.locked ? c : { ...c, hex: rgbToHex(hslToRgb({ h: Math.random() * 360, s: 45 + Math.random() * 45, l: 25 + Math.random() * 50 })) }));
      return commitHistory(state, next, "Shuffled unlocked colors");
    }
    case "UNDO": {
      if (state.historyIndex <= 0) return state;
      const idx = state.historyIndex - 1;
      return { ...state, colors: state.history[idx].colors, historyIndex: idx };
    }
    case "REDO": {
      if (state.historyIndex >= state.history.length - 1) return state;
      const idx = state.historyIndex + 1;
      return { ...state, colors: state.history[idx].colors, historyIndex: idx };
    }
    case "JUMP_TO_HISTORY": {
      const idx = clamp(action.index, 0, state.history.length - 1);
      return { ...state, colors: state.history[idx].colors, historyIndex: idx };
    }
    default:
      return state;
  }
}
const initialPaletteState = { colors: DEFAULT_PALETTE, history: [{ colors: DEFAULT_PALETTE, label: "Initial palette", at: Date.now() }], historyIndex: 0 };

/* ============================== top bar ============================== */
function TopBar({ theme, toggleTheme, onOpenCommandPalette, canUndo, canRedo, onUndo, onRedo, dockOpen, onToggleDock, syncStatus, onResetWorkspace, onSpawnPanel, onOpenSettings, onOpenWelcome, isNarrow, lang, onSetLang }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <header
      className="h-14 shrink-0 flex items-center gap-4 px-4"
      style={{ background: t.surface, borderBottom: `1px solid ${t.border}` }}
    >
      <div className="flex items-center gap-2.5 pr-3 shrink-0" style={{ borderRight: `1px solid ${t.borderSoft}` }}>
        <BrandMark size={26} />
        <span className="hidden sm:inline text-[15px] font-semibold tracking-tight" style={{ fontFamily: FONT_DISPLAY, color: t.textPrimary }}>Verynie</span>
      </div>

      <button
        onClick={onOpenCommandPalette}
        className="flex-1 max-w-md flex items-center gap-2 px-3 py-1.5 rounded-lg text-left transition-colors"
        style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}
        onMouseEnter={(e) => (e.currentTarget.style.background = t.surfaceHover)}
        onMouseLeave={(e) => (e.currentTarget.style.background = t.surface2)}
      >
        <Search size={14} style={{ color: t.textTertiary }} />
        <span className="hidden sm:inline text-[13px] flex-1" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("topbar.search")}</span>
        <span className="hidden sm:flex items-center gap-0.5 text-[10.5px] px-1.5 py-0.5 rounded" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO, border: `1px solid ${t.borderSoft}` }}>
          <Command size={10} />K
        </span>
      </button>

      <div className="flex-1" />

      <SyncIndicator status={syncStatus} />

      <div className="flex items-center gap-1">
        <IconBtn icon={RotateCcw} title={tr("topbar.undo")} onClick={onUndo} disabled={!canUndo} />
        <IconBtn icon={RotateCw} title={tr("topbar.redo")} onClick={onRedo} disabled={!canRedo} />
        <div className="w-px h-5 mx-1" style={{ background: t.borderSoft }} />
        <IconBtn icon={theme === "dark" ? Sun : Moon} title={tr("topbar.toggleTheme")} onClick={toggleTheme} />
        <IconBtn icon={PanelRight} title={dockOpen ? tr("topbar.hideInspector") : tr("topbar.showInspector")} onClick={onToggleDock} active={dockOpen} />
        <PanelsMenu onSpawn={onSpawnPanel} hidden={isNarrow} />
        <IconBtn icon={Info} title={tr("topbar.guide")} onClick={onOpenWelcome} />
        {isTauri() && <IconBtn icon={Settings} title={tr("topbar.settings")} onClick={onOpenSettings} />}
        <IconBtn icon={Trash2} title={tr("topbar.resetWorkspace")} onClick={onResetWorkspace} />
        <div className="w-px h-5 mx-1" style={{ background: t.borderSoft }} />
        <LanguageButton lang={lang} onSetLang={onSetLang} />
      </div>
    </header>
  );
}

function LanguageButton({ lang, onSetLang }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);
  const current = LANGS.find((l) => l.id === lang) || LANGS[0];
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-[11px] font-semibold"
        style={{ color: t.textSecondary, background: t.surface2, border: `1px solid ${t.borderSoft}` }}
        title="Language"
      >
        {current.id.toUpperCase()}
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-[90] w-36 rounded-xl p-1 shadow-lg" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
          {LANGS.map((l) => (
            <button
              key={l.id}
              onClick={() => { onSetLang(l.id); setOpen(false); }}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] text-left"
              style={{ color: l.id === lang ? t.accent : t.textPrimary, background: l.id === lang ? `${t.accent}14` : "transparent", fontFamily: FONT_BODY }}
            >
              <span>{l.label}</span>
              {l.id === lang && <Check size={13} style={{ color: t.accent }} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SyncIndicator({ status }) {
  const t = useT();
  const { tr } = useI18n();
  const map = {
    loading: { icon: Loader2, label: tr("sync.loading"), color: t.textTertiary, spin: true },
    saving: { icon: Loader2, label: tr("sync.saving"), color: t.textTertiary, spin: true },
    saved: { icon: Check, label: tr("sync.saved"), color: t.success },
    unavailable: { icon: AlertTriangle, label: tr("sync.unavailable"), color: t.warning },
    error: { icon: AlertTriangle, label: tr("sync.failed"), color: t.danger },
  };
  const cfg = map[status];
  if (!cfg) return null;
  const Icon = cfg.icon;
  return (
    <span
      className="hidden md:flex items-center gap-1.5 text-[10.5px] px-2.5 py-1 rounded-full mr-2"
      style={{ background: t.surface2, color: cfg.color, fontFamily: FONT_BODY }}
      title={cfg.label}
    >
      <Icon size={11} className={cfg.spin ? "animate-spin" : ""} />
      {cfg.label}
    </span>
  );
}

/* ============================== nav rail ============================== */
function NavIconButton({ item, active, onClick }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <button
      title={tr(item.label)}
      onClick={onClick}
      className="relative w-11 h-11 flex items-center justify-center rounded-xl transition-colors shrink-0"
      style={{ background: active ? `${t.accent}1E` : "transparent", color: active ? t.accent : t.textTertiary }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = t.surfaceHover; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
    >
      {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full" style={{ background: t.accent }} />}
      <item.icon size={19} strokeWidth={2} />
    </button>
  );
}

function NavRow({ item, active, onClick }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <button
      onClick={onClick}
      title={tr(item.desc)}
      className="relative w-full flex items-center gap-2.5 pl-3 pr-2.5 py-2 rounded-lg text-left transition-colors"
      style={{ background: active ? `${t.accent}1E` : "transparent", color: active ? t.accent : t.textSecondary }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = t.surfaceHover; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
    >
      {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full" style={{ background: t.accent }} />}
      <item.icon size={16} strokeWidth={2} className="shrink-0" />
      <span className="text-[12.5px] font-medium truncate" style={{ fontFamily: FONT_BODY, color: active ? t.accent : t.textPrimary }}>{tr(item.label)}</span>
    </button>
  );
}

function NavRail({ activeTab, setActiveTab, items, compact, onToggleCompact, collapsedGroups, onToggleGroup, canToggleCompact = true }) {
  const t = useT();
  const { tr } = useI18n();
  const overview = items.find((n) => n.id === "overview");
  const rest = items.filter((n) => n.id !== "overview");

  if (compact) {
    return (
      <nav className="nav-rail w-16 shrink-0 flex flex-col items-center py-3 gap-1 overflow-y-auto overflow-x-hidden" style={{ background: t.surface, borderRight: `1px solid ${t.border}` }}>
        {overview && <NavIconButton item={overview} active={activeTab === overview.id} onClick={() => setActiveTab(overview.id)} />}
        <div className="w-7 h-px my-1 shrink-0" style={{ background: t.borderSoft }} />
        {rest.map((item) => (
          <NavIconButton key={item.id} item={item} active={activeTab === item.id} onClick={() => setActiveTab(item.id)} />
        ))}
        <div className="flex-1" />
        {canToggleCompact && (
          <button
            title={tr("topbar.expandSidebar")}
            onClick={onToggleCompact}
            className="w-9 h-9 flex items-center justify-center rounded-lg shrink-0"
            style={{ color: t.textTertiary }}
            onMouseEnter={(e) => { e.currentTarget.style.background = t.surfaceHover; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
          >
            <ChevronDown size={16} style={{ transform: "rotate(-90deg)" }} />
          </button>
        )}
      </nav>
    );
  }

  const grouped = NAV_GROUPS
    .map((g) => ({ ...g, items: rest.filter((n) => (n.group || "pinned") === g.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <nav className="w-[232px] shrink-0 flex flex-col overflow-hidden" style={{ background: t.surface, borderRight: `1px solid ${t.border}` }}>
      <div className="px-2 pt-3">
        {overview && <NavRow item={overview} active={activeTab === overview.id} onClick={() => setActiveTab(overview.id)} />}
      </div>
      <div className="h-px mx-3 my-2 shrink-0" style={{ background: t.borderSoft }} />
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2 nav-rail">
        {grouped.map((g) => {
          const collapsedState = !!collapsedGroups[g.id];
          return (
            <div key={g.id} className="mb-0.5">
              <button
                onClick={() => onToggleGroup(g.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg mt-2"
              >
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(g.label)}</span>
                <ChevronDown size={12} style={{ color: t.textTertiary, transform: collapsedState ? "rotate(-90deg)" : "none", transition: "transform 0.15s" }} />
              </button>
              {!collapsedState && (
                <div className="space-y-[1px]">
                  {g.items.map((item) => (
                    <NavRow key={item.id} item={item} active={activeTab === item.id} onClick={() => setActiveTab(item.id)} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="px-2 py-2 shrink-0" style={{ borderTop: `1px solid ${t.borderSoft}` }}>
        <button
          onClick={onToggleCompact}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[11.5px]"
          style={{ color: t.textTertiary, fontFamily: FONT_BODY }}
          onMouseEnter={(e) => { e.currentTarget.style.background = t.surfaceHover; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
        >
          <ChevronDown size={14} style={{ transform: "rotate(90deg)" }} />
          {tr("topbar.collapseSidebar")}
        </button>
      </div>
    </nav>
  );
}

/* ============================== inspector dock (resizable) ============================== */
function InspectorDock({ width, onWidthChange, inspectedHex, setInspectedHex, colors, resizable = true, onClose }: {
  width?: any; onWidthChange?: any; inspectedHex?: any; setInspectedHex?: any;
  colors?: any; resizable?: boolean; onClose?: any;
}) {
  const t = useT();
  const { tr } = useI18n();
  const draggingRef = useRef(false);

  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      onWidthChange(clamp(window.innerWidth - e.clientX, 240, 440));
    };
    const onUp = () => { draggingRef.current = false; document.body.style.cursor = ""; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [onWidthChange]);

  const rgb = hexToRgb(inspectedHex);
  const hsl = rgbToHsl(rgb);
  const wContrast = contrastRatio(inspectedHex, "#FFFFFF");
  const bContrast = contrastRatio(inspectedHex, "#000000");

  return (
    <aside className="relative shrink-0 flex flex-col overflow-hidden h-full" style={{ width, borderLeft: `1px solid ${t.border}`, background: t.surface }}>
      {resizable && (
        <div
          onMouseDown={(e) => { e.preventDefault(); draggingRef.current = true; document.body.style.cursor = "col-resize"; }}
          className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize z-10"
          style={{ marginLeft: -3, background: t.accent, opacity: 0.12 }}
        />
      )}
      <div className="p-4 overflow-y-auto flex-1">
        {onClose && (
          <div className="flex justify-end mb-1">
            <IconBtn icon={X} title={tr("dock.close")} onClick={onClose} />
          </div>
        )}
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dock.inspector")}</div>

        <div className="w-full h-20 rounded-xl mb-3" style={{ background: inspectedHex, border: `1px solid ${t.borderSoft}` }} />
        <div className="flex items-center gap-2 mb-1">
          <AdvancedColorPicker
            value={inspectedHex}
            onChange={setInspectedHex}
            swatches={colors.map((c) => c.hex)}
            size={28} rounded="rounded-lg"
            title={tr("dock.pickColor")}
          />
          <input
            value={inspectedHex}
            onChange={(e) => { const n = normalizeHex(e.target.value); if (n) setInspectedHex(n); }}
            className="flex-1 min-w-0 bg-transparent outline-none text-[12.5px]"
            style={{ color: t.textPrimary, fontFamily: FONT_MONO }}
          />
        </div>
        <div className="text-[12px] mb-3.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{colorDisplayName(inspectedHex)}</div>

        <div className="space-y-1 mb-4">
          <CopyRow label="RGB" value={`${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`} />
          <CopyRow label="HSL" value={`${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`} />
        </div>

        <div className="grid grid-cols-2 gap-2 mb-5">
          <div className="rounded-lg p-2 text-center" style={{ background: "#FFFFFF" }}>
            <div className="text-[11px] font-semibold" style={{ color: wContrast >= 4.5 ? "#1DA766" : "#D8394C", fontFamily: FONT_MONO }}>{wContrast.toFixed(2)}:1</div>
            <div className="text-[9px]" style={{ color: "#00000099", fontFamily: FONT_BODY }}>{tr("dock.onWhite")}</div>
          </div>
          <div className="rounded-lg p-2 text-center" style={{ background: "#0A0A0A" }}>
            <div className="text-[11px] font-semibold" style={{ color: bContrast >= 4.5 ? "#33D488" : "#F0596B", fontFamily: FONT_MONO }}>{bContrast.toFixed(2)}:1</div>
            <div className="text-[9px]" style={{ color: "#FFFFFF99", fontFamily: FONT_BODY }}>{tr("dock.onBlack")}</div>
          </div>
        </div>

        <div className="text-[10.5px] font-semibold uppercase tracking-[0.1em] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dock.activePalette")}</div>
        <div className="flex flex-wrap gap-1.5">
          {colors.map((c) => (
            <button
              key={c.id} onClick={() => setInspectedHex(c.hex)} title={c.hex}
              className="w-7 h-7 rounded-lg"
              style={{ background: c.hex, border: inspectedHex === c.hex ? `2px solid ${t.accent}` : `1px solid ${t.borderSoft}` }}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}

/* ============================== floating panels (real multi-panel docking) ============================== */
function FloatingWindow({ id, title, icon: Icon, x, y, width, height, zIndex, onMove, onResize, onClose, onFocus, children }) {
  const t = useT();
  const { tr } = useI18n();
  const dragRef = useRef(null);
  const resizeRef = useRef(null);

  useEffect(() => {
    const onMouseMove = (e) => {
      if (dragRef.current) {
        const { startX, startY, origX, origY } = dragRef.current;
        onMove(id, clamp(origX + (e.clientX - startX), 0, Math.max(0, window.innerWidth - 90)), clamp(origY + (e.clientY - startY), 0, Math.max(0, window.innerHeight - 44)));
      }
      if (resizeRef.current) {
        const { startX, startY, origW, origH } = resizeRef.current;
        onResize(id, clamp(origW + (e.clientX - startX), 260, 640), clamp(origH + (e.clientY - startY), 200, 560));
      }
    };
    const onMouseUp = () => { dragRef.current = null; resizeRef.current = null; };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => { window.removeEventListener("mousemove", onMouseMove); window.removeEventListener("mouseup", onMouseUp); };
  }, [id, onMove, onResize]);

  return (
    <div
      className="fixed rounded-2xl overflow-hidden shadow-2xl flex flex-col"
      style={{ left: x, top: y, width, height, zIndex, background: t.surface, border: `1px solid ${t.border}` }}
      onMouseDownCapture={() => onFocus(id)}
    >
      <div
        onMouseDown={(e) => { dragRef.current = { startX: e.clientX, startY: e.clientY, origX: x, origY: y }; }}
        className="flex items-center gap-2 px-3 py-2 cursor-move shrink-0"
        style={{ background: t.surface2, borderBottom: `1px solid ${t.borderSoft}` }}
      >
        <Icon size={13} style={{ color: t.textTertiary }} />
        <span className="flex-1 text-[12px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{title}</span>
        <IconBtn icon={X} size={22} title={tr("panel.close")} onClick={() => onClose(id)} />
      </div>
      <div className="flex-1 overflow-y-auto p-3">{children}</div>
      <div
        onMouseDown={(e) => { e.stopPropagation(); resizeRef.current = { startX: e.clientX, startY: e.clientY, origW: width, origH: height }; }}
        className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize"
        style={{ background: `linear-gradient(135deg, transparent 50%, ${t.border} 50%)` }}
      />
    </div>
  );
}

function NotesPanelContent({ value, onChange }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <textarea
      value={value} onChange={(e) => onChange(e.target.value)}
      placeholder={tr("panel.notesPlaceholder")}
      className="w-full h-full outline-none resize-none text-[13px] bg-transparent"
      style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
    />
  );
}

function ConvertPanelContent({ hex }) {
  const t = useT();
  const { tr } = useI18n();
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb);
  const hsv = rgbToHsv(rgb);
  const cmyk = rgbToCmyk(rgb);
  return (
    <div>
      <div className="w-full h-12 rounded-lg mb-2.5" style={{ background: hex, border: `1px solid ${t.borderSoft}` }} />
      <div className="space-y-1.5">
        <CopyRow label="HEX" value={hex} />
        <CopyRow label="RGB" value={`${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`} />
        <CopyRow label="HSL" value={`${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`} />
        <CopyRow label="HSV" value={`${Math.round(hsv.h)}, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%`} />
        <CopyRow label="CMYK" value={`${Math.round(cmyk.c)}, ${Math.round(cmyk.m)}, ${Math.round(cmyk.y)}, ${Math.round(cmyk.k)}`} />
      </div>
      <p className="text-[10.5px] mt-3 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("panel.convertHint")}</p>
    </div>
  );
}

function HistoryPanelContent({ history, historyIndex, onJump }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <div className="space-y-1.5">
      {history.map((entry, i) => (
        <button
          key={i} onClick={() => onJump(i)}
          className="w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-colors"
          style={{ background: i === historyIndex ? `${t.accent}1E` : "transparent", border: `1px solid ${i === historyIndex ? t.accent + "66" : "transparent"}` }}
        >
          <span className="text-[10px] w-5 shrink-0" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{i + 1}</span>
          <div className="flex rounded overflow-hidden shrink-0" style={{ height: 18, width: 44 }}>
            {entry.colors.map((c, ci) => <div key={ci} className="flex-1" style={{ background: c.hex }} />)}
          </div>
          <span className="text-[10.5px] truncate flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{entry.label}</span>
        </button>
      ))}
      <p className="text-[10.5px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("panel.historyHint")}</p>
    </div>
  );
}

function PanelsMenu({ onSpawn, hidden }) {
  const t = useT();
  const { tr } = useI18n();
  const [open, setOpen] = useState(false);
  if (hidden) return null;
  return (
    <div className="relative">
      <IconBtn icon={Layers} title={tr("panels.open")} onClick={() => setOpen((o) => !o)} active={open} />
      {open && (
        <>
          <div className="fixed inset-0 z-[94]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-10 w-56 rounded-xl overflow-hidden shadow-2xl z-[95]" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            {FLOATING_PANEL_KINDS.map((k) => (
              <button
                key={k.id} onClick={() => { onSpawn(k.id); setOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors"
                style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
                onMouseEnter={(e) => (e.currentTarget.style.background = t.surface2)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <k.icon size={14} style={{ color: t.textTertiary }} />
                <span className="text-[13px]">{tr(k.label)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ============================== command palette ============================== */
function CommandPalette({ open, onClose, actions }) {
  const t = useT();
  const { tr } = useI18n();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef(null);
  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(query) || (a.group || "").toLowerCase().includes(query));
  }, [q, actions]);

  useEffect(() => { if (open) { setQ(""); setIdx(0); setTimeout(() => inputRef.current?.focus(), 20); } }, [open]);
  useEffect(() => { setIdx(0); }, [q]);

  if (!open) return null;

  const handleKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(filtered.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const a = filtered[idx]; if (a) { a.run(); onClose(); } }
    else if (e.key === "Escape") { onClose(); }
  };

  return (
    <ModalShell onClose={onClose} width={560}>
      <div className="flex items-center gap-2.5 px-4 py-3.5" style={{ borderBottom: `1px solid ${t.borderSoft}` }}>
        <Search size={16} style={{ color: t.textTertiary }} />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={handleKey}
          placeholder={tr("cmd.placeholder")}
          className="flex-1 bg-transparent outline-none text-[14px]"
          style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <kbd className="text-[10.5px] px-1.5 py-0.5 rounded" style={{ background: t.surface2, color: t.textTertiary, fontFamily: FONT_MONO }}>ESC</kbd>
      </div>
      <div className="max-h-[50vh] overflow-y-auto py-1.5">
        {filtered.length === 0 && (
          <div className="px-4 py-8 text-center text-[13px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("cmd.nomatch")}</div>
        )}
        {filtered.map((a, i) => (
          <button
            key={a.id}
            onClick={() => { a.run(); onClose(); }}
            onMouseEnter={() => setIdx(i)}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-left"
            style={{ background: idx === i ? t.surface2 : "transparent" }}
          >
            <a.icon size={15} style={{ color: idx === i ? t.accent : t.textTertiary }} />
            <span className="flex-1 text-[13.5px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{a.label}</span>
            {a.group && <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{a.group}</span>}
          </button>
        ))}
      </div>
    </ModalShell>
  );
}

/* ============================== active palette dock ============================== */
function DockSwatchDetail({ color, onClose, dispatch, onInspect, pushToast, canRemove }) {
  const t = useT();
  const { tr } = useI18n();
  const rgb = hexToRgb(color.hex);
  const hsl = rgbToHsl(rgb);
  const hsv = rgbToHsv(rgb);
  const cmyk = rgbToCmyk(rgb);
  return (
    <div
      className="absolute bottom-full mb-2 left-0 w-64 rounded-xl shadow-2xl p-3 z-30"
      style={{ background: t.surface, border: `1px solid ${t.border}` }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="w-9 h-9 rounded-lg shrink-0" style={{ background: color.hex, border: `1px solid ${t.borderSoft}` }} />
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{colorDisplayName(color.hex, tr)}</div>
          <input
            value={color.hex}
            onChange={(e) => { const n = normalizeHex(e.target.value); if (n) dispatch({ type: "SET_HEX", id: color.id, hex: n }); }}
            className="text-[11px] bg-transparent outline-none w-full"
            style={{ color: t.textTertiary, fontFamily: FONT_MONO }}
          />
        </div>
      </div>
      <div className="space-y-1">
        <CopyRow label="HEX" value={color.hex} />
        <CopyRow label="RGB" value={`${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`} />
        <CopyRow label="HSL" value={`${Math.round(hsl.h)}°, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`} />
        <CopyRow label="HSV" value={`${Math.round(hsv.h)}°, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%`} />
        <CopyRow label="CMYK" value={`${Math.round(cmyk.c)}, ${Math.round(cmyk.m)}, ${Math.round(cmyk.y)}, ${Math.round(cmyk.k)}`} />
      </div>
      <div className="flex items-center gap-1.5 mt-3">
        <Btn size="sm" variant="subtle" icon={Eye} onClick={() => { onInspect(color.hex); onClose(); }}>{tr("dock.inspect")}</Btn>
        <Btn size="sm" variant="subtle" icon={color.locked ? Unlock : Lock} onClick={() => dispatch({ type: "TOGGLE_LOCK", id: color.id })}>{color.locked ? tr("dock.unlock") : tr("dock.lock")}</Btn>
        <Btn size="sm" variant="danger" icon={Trash2} disabled={!canRemove} title={canRemove ? tr("common.remove") : tr("palette.minOneColor")} onClick={() => { dispatch({ type: "REMOVE", id: color.id }); onClose(); }} />
      </div>
    </div>
  );
}

function ActivePaletteDock({ colors, dispatch, harmonyType, setHarmonyType, onInspect, pushToast, onOpenSaveModal, onOpenExportModal, isNarrow }) {
  const t = useT();
  const { tr } = useI18n();
  const [openId, setOpenId] = useState(null);

  return (
    <div className="shrink-0 flex items-center gap-3 px-4 h-[76px]" style={{ background: t.surface, borderTop: `1px solid ${t.border}` }}>
      <div className="flex items-center gap-1.5 pr-3 shrink-0" style={{ borderRight: `1px solid ${t.borderSoft}` }}>
        <Layers size={14} style={{ color: t.textTertiary }} />
        {!isNarrow && <span className="text-[11px] uppercase tracking-[0.1em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dock.active")}</span>}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto py-1 min-w-0 flex-1">
        {colors.map((c) => (
          <div key={c.id} className="relative">
            <button
              onClick={() => setOpenId(openId === c.id ? null : c.id)}
              aria-label={c.locked ? tr("dock.swatchAriaLocked", { name: colorDisplayName(c.hex, tr), hex: c.hex }) : tr("dock.swatchAria", { name: colorDisplayName(c.hex, tr), hex: c.hex })}
              className="relative w-11 h-11 rounded-xl shrink-0 transition-transform hover:-translate-y-0.5"
              style={{ background: c.hex, border: `1px solid rgba(0,0,0,0.15)`, boxShadow: openId === c.id ? `0 0 0 2px ${t.surface}, 0 0 0 4px ${t.accent}` : "0 1px 3px rgba(0,0,0,0.2)" }}
            >
              {c.locked && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <Lock size={9} style={{ color: t.textPrimary }} />
                </span>
              )}
            </button>
            {openId === c.id && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setOpenId(null)} />
                <DockSwatchDetail color={c} onClose={() => setOpenId(null)} dispatch={dispatch} onInspect={onInspect} pushToast={pushToast} canRemove={colors.length > 1} />
              </>
            )}
          </div>
        ))}
        {colors.length < 10 && (
        <button
          onClick={() => dispatch({ type: "ADD", hex: rgbToHex(hslToRgb({ h: Math.random() * 360, s: 60, l: 50 })) })}
          className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center transition-colors"
          style={{ border: `1.5px dashed ${t.border}`, color: t.textTertiary }}
          title={tr("dock.addColor")}
          aria-label={tr("dock.addRandom")}
        >
          <Plus size={16} />
        </button>
        )}
      </div>

      {!isNarrow && (
        <>
          <Select value={harmonyType} onChange={setHarmonyType} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} style={{ minWidth: 168 }} />
          <IconBtn icon={RefreshCw} title={tr("cmd.regen")} onClick={() => dispatch({ type: "REGENERATE", harmonyType })} />
          <IconBtn icon={Shuffle} title={tr("cmd.shuffle")} onClick={() => dispatch({ type: "SHUFFLE" })} />
          <div className="w-px h-6 mx-0.5" style={{ background: t.borderSoft }} />
        </>
      )}
      <IconBtn icon={Save} title={tr("dock.saveToLibrary")} onClick={onOpenSaveModal} />
      <IconBtn icon={Download} title={tr("export.title")} onClick={onOpenExportModal} />
    </div>
  );
}

/* ============================== tab: overview ============================== */
/* Shared card for the Overview's "Start here" picks and the grouped engine
   sections, one visual language for every launcher on the page. */
function OverviewCard({ item, onClick, big }: { item?: any; onClick?: any; big?: boolean }) {
  const { tr } = useI18n();
  const t = useT();
  return (
    <button
      onClick={onClick}
      className="text-left rounded-2xl transition-colors group"
      style={{ background: t.surface, border: `1px solid ${t.border}`, padding: big ? 18 : 16 }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = t.accent + "55")}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = t.border)}
    >
      <div className="rounded-lg flex items-center justify-center mb-3" style={{ width: big ? 40 : 36, height: big ? 40 : 36, background: `${t.accent}18` }}>
        <item.icon size={big ? 18 : 16} style={{ color: t.accent }} />
      </div>
      <div className="flex items-center gap-1.5 mb-1">
        <h3 style={{ fontSize: big ? 14.5 : 13.5, fontWeight: 600, color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(item.label)}</h3>
        <ArrowUpRight size={12} style={{ color: t.textTertiary }} className="opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <p className="text-[12px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(item.desc)}</p>
    </button>
  );
}

const OVERVIEW_QUICK_START = ["palette", "ai", "extract"];

function OverviewTab({ colors, theme, setActiveTab }) {
  const { tr } = useI18n();
  const t = useT();
  const quickStart = NAV_ITEMS.filter((n) => OVERVIEW_QUICK_START.includes(n.id));
  const grouped = NAV_GROUPS
    .filter((g) => g.id !== "pinned")
    .map((g) => ({ ...g, items: NAV_ITEMS.filter((n) => n.group === g.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 space-y-11">
      <div>
        <div className="mb-5"><BrandMark size={72} /></div>
        <h1 className="text-[32px] leading-[1.1] font-semibold tracking-tight mb-2.5" style={{ fontFamily: FONT_DISPLAY, color: t.textPrimary }}>
          {tr("overview.hero1")}<br />{tr("overview.hero2")}
        </h1>
        <p className="text-[14px] max-w-lg leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
          {tr("overview.heroBody")}
        </p>
      </div>

      <div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("group.core")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {quickStart.map((n) => (
            <OverviewCard key={n.id} item={n} big onClick={() => setActiveTab(n.id)} />
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dock.activePalette")}</h2>
          <button onClick={() => setActiveTab("palette")} className="text-[12px] flex items-center gap-1" style={{ color: t.accent, fontFamily: FONT_BODY }}>
            {tr("overview.openPaletteStudio")} <ArrowRight size={12} />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {colors.map((c) => {
            const wContrast = contrastRatio(c.hex, "#FFFFFF");
            const bContrast = contrastRatio(c.hex, "#000000");
            return (
              <div key={c.id} className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${t.border}` }}>
                <div className="h-20" style={{ background: c.hex }} />
                <div className="p-3" style={{ background: t.surface }}>
                  <div className="text-[12.5px] font-medium mb-0.5 truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{colorDisplayName(c.hex, tr)}</div>
                  <div className="text-[11px] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{c.hex}</div>
                  <div className="flex gap-1">
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: t.surface2, color: wContrast >= 4.5 ? t.success : t.textTertiary, fontFamily: FONT_MONO }}>{tr("overview.vsWhite", { v: wContrast.toFixed(1) })}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: t.surface2, color: bContrast >= 4.5 ? t.success : t.textTertiary, fontFamily: FONT_MONO }}>{tr("overview.vsBlack", { v: bContrast.toFixed(1) })}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {grouped.map((g) => (
        <div key={g.id}>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(g.label)}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {g.items.map((n) => (
              <OverviewCard key={n.id} item={n} onClick={() => setActiveTab(n.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ============================== harmony wheel ============================== */
const WHEEL_HUE_CSS = "conic-gradient(from 0deg, #FF0000, #FFEE00, #22FF00, #00FFD5, #0033FF, #C400FF, #FF0000)";

function HarmonyWheel({ baseHex, harmonyType, onBaseChange, onCommit }) {
  const { tr } = useI18n();
  const t = useT();
  const wheelRef = useRef(null);
  const size = 236;
  const center = size / 2;
  const maxR = size / 2 - 16;
  const { h: baseH, s: baseS, l: baseL } = rgbToHsl(hexToRgb(baseHex));

  const isMulti = ["complementary", "splitComplementary", "triadic", "tetradic", "square"].includes(harmonyType);
  const offsets = isMulti ? harmonyOffsets(harmonyType) : [0];
  const hues = offsets.map((o) => ((baseH + o) % 360 + 360) % 360);

  const posFor = (hue, sat) => {
    const rad = ((hue - 90) * Math.PI) / 180;
    const r = (clamp(sat, 0, 100) / 100) * maxR;
    return { x: center + r * Math.cos(rad), y: center + r * Math.sin(rad) };
  };

  const fromPointer = (clientX, clientY) => {
    const rect = wheelRef.current.getBoundingClientRect();
    const x = clientX - rect.left - center;
    const y = clientY - rect.top - center;
    let angle = (Math.atan2(y, x) * 180) / Math.PI + 90;
    angle = ((angle % 360) + 360) % 360;
    const dist = Math.min(maxR, Math.hypot(x, y));
    const sat = clamp((dist / maxR) * 100, 3, 100);
    return { h: angle, s: sat };
  };

  const drag = useRef(false);
  const handleMove = (e) => {
    if (!drag.current) return;
    const { h, s } = fromPointer(e.clientX, e.clientY);
    onBaseChange(rgbToHex(hslToRgb({ h, s, l: baseL })));
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        ref={wheelRef}
        onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); handleMove(e); }}
        onPointerMove={handleMove}
        onPointerUp={() => { drag.current = false; onCommit && onCommit(); }}
        className="relative rounded-full cursor-crosshair"
        style={{ width: size, height: size, background: WHEEL_HUE_CSS, boxShadow: `inset 0 0 0 1px ${t.borderSoft}` }}
      >
        <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: `radial-gradient(circle, ${t.surface} 0%, ${t.surface}66 38%, transparent 72%)` }} />
        <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
          {hues.slice(1).map((hh, i) => {
            const p1 = posFor(baseH, baseS), p2 = posFor(hh, baseS);
            return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke={t.textPrimary} strokeOpacity={0.28} strokeWidth={1.5} />;
          })}
        </svg>
        {hues.map((hh, i) => {
          const pos = i === 0 ? posFor(baseH, baseS) : posFor(hh, baseS);
          const hex = rgbToHex(hslToRgb({ h: hh, s: baseS, l: baseL }));
          return (
            <div
              key={i}
              className="absolute rounded-full pointer-events-none"
              style={{
                left: pos.x, top: pos.y, width: i === 0 ? 24 : 17, height: i === 0 ? 24 : 17,
                transform: "translate(-50%,-50%)", background: hex,
                border: `2.5px solid ${t.surface}`, boxShadow: "0 1px 5px rgba(0,0,0,0.35)",
              }}
            />
          );
        })}
      </div>
      <div className="w-full max-w-[236px]">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("intelligence.lightnessCaps")}</span>
          <span className="text-[11px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{Math.round(baseL)}%</span>
        </div>
        <input
          type="range" min={0} max={100} value={baseL}
          onChange={(e) => onBaseChange(rgbToHex(hslToRgb({ h: baseH, s: baseS, l: Number(e.target.value) })))}
          onMouseUp={() => onCommit && onCommit()}
          onTouchEnd={() => onCommit && onCommit()}
          className="w-full accent-current" style={{ color: t.accent, height: 18 }}
        />
      </div>
    </div>
  );
}

/* ============================== tab: color intelligence ============================== */
function IntelligenceTab({ inspectedHex, setInspectedHex, harmonyType, setHarmonyType, dispatch, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const [hexInput, setHexInput] = useState(inspectedHex);
  useEffect(() => setHexInput(inspectedHex), [inspectedHex]);

  const rgb = hexToRgb(inspectedHex);
  const hsl = rgbToHsl(rgb);
  const hsv = rgbToHsv(rgb);
  const cmyk = rgbToCmyk(rgb);
  const scores = colorScores(inspectedHex);
  const tags = moodTags(inspectedHex, tr);
  const wContrast = contrastRatio(inspectedHex, "#FFFFFF");
  const bContrast = contrastRatio(inspectedHex, "#000000");

  const harmonySwatches = useMemo(() => generateHarmonyPalette(inspectedHex, harmonyType, 5), [inspectedHex, harmonyType]);

  const commitHex = (h) => { const n = normalizeHex(h); if (n) setInspectedHex(n); };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-5">
        <Panel eyebrow={tr("intelligence.engine")} title={tr("intelligence.identify")}>
          <div className="flex items-center gap-4 mb-5">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl shrink-0" style={{ background: inspectedHex, border: `1px solid ${t.borderSoft}` }} />
              <input
                type="color" value={isValidHex(inspectedHex) ? normalizeHex(inspectedHex) : "#888888"}
                onChange={(e) => commitHex(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer w-20 h-20"
                title={tr("common.pickColor")}
              />
            </div>
            <div className="flex-1">
              <div className="text-[19px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{colorDisplayName(inspectedHex, tr)}</div>
              <input
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                onBlur={() => commitHex(hexInput)}
                onKeyDown={(e) => e.key === "Enter" && commitHex(hexInput)}
                className="text-[13px] px-2.5 py-1.5 rounded-lg outline-none w-32"
                style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
              />
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {tags.map((tag) => <Pill key={tag}>{tag}</Pill>)}
                <Pill tone="accent">{warmCoolPrecise(hsl.h, tr)}</Pill>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-1">
            <div className="text-center p-2.5 rounded-xl" style={{ background: t.surface2 }}>
              <div className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{Math.round(hsl.h)}°</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("intelligence.hue")}</div>
            </div>
            <div className="text-center p-2.5 rounded-xl" style={{ background: t.surface2 }}>
              <div className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{Math.round(hsl.s)}%</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("intelligence.saturation")}</div>
            </div>
            <div className="text-center p-2.5 rounded-xl" style={{ background: t.surface2 }}>
              <div className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{Math.round(hsl.l)}%</div>
              <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("intelligence.lightness")}</div>
            </div>
          </div>
        </Panel>

        <Panel eyebrow={tr("intelligence.model")} title={tr("intelligence.personality")} action={<span title={tr("intelligence.personalityHint")}><Info size={13} style={{ color: t.textTertiary }} /></span>}>
          <div className="space-y-3.5">
            {DIM_ORDER.map((d) => (
              <div key={d} title={tr(`brand.dim.${d}.hint`)}>
                <ScoreBar label={tr(`brand.dim.${d}.label`)} value={scores[d]} />
              </div>
            ))}
          </div>
        </Panel>

        <Panel eyebrow={tr("intelligence.conversion")} title={tr("intelligence.everyFormat")}>
          <div className="grid grid-cols-2 gap-1.5">
            <CopyRow label="HEX" value={inspectedHex} />
            <CopyRow label="RGB" value={`rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`} />
            <CopyRow label="HSL" value={`hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`} />
            <CopyRow label="HSV" value={`${Math.round(hsv.h)}°, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%`} />
            <CopyRow label="CMYK" value={`${Math.round(cmyk.c)}, ${Math.round(cmyk.m)}, ${Math.round(cmyk.y)}, ${Math.round(cmyk.k)}`} />
            <CopyRow label="CONTRAST" value={`${wContrast.toFixed(2)}★ / ${bContrast.toFixed(2)}▪`} />
          </div>
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel eyebrow={tr("intelligence.harmonyEngine")} title={tr("intelligence.interactiveWheel")} action={<Select value={harmonyType} onChange={setHarmonyType} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} />}>
          <div className="flex justify-center py-2">
            <HarmonyWheel baseHex={inspectedHex} harmonyType={harmonyType} onBaseChange={setInspectedHex} onCommit={() => {}} />
          </div>
          <p className="text-[11.5px] text-center mt-3" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("intelligence.wheelHint")}</p>
        </Panel>

        <Panel title={tr("intelligence.generatedHarmony")} action={
          <Btn size="sm" variant="primary" icon={Check} onClick={() => { dispatch({ type: "REPLACE_ALL", colors: harmonySwatches }); pushToast(tr("toast.appliedToPalette"), "check"); }}>
            {tr("intelligence.applyToPalette")}
          </Btn>
        }>
          <div className="flex gap-2">
            {harmonySwatches.map((hex, i) => (
              <button key={i} onClick={() => setInspectedHex(hex)} className="flex-1 group">
                <div className="h-16 rounded-xl mb-1.5 transition-transform group-hover:-translate-y-0.5" style={{ background: hex, border: `1px solid ${t.borderSoft}` }} />
                <div className="text-[10.5px] text-center" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{hex}</div>
              </button>
            ))}
          </div>
        </Panel>

        <Panel eyebrow={tr("intelligence.a11yOverview")} title={tr("intelligence.quickCheck")}>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: t.surface2 }}>
              <span className="text-[12px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("intelligence.onWhite")}</span>
              <Pill tone={wContrast >= 4.5 ? "success" : wContrast >= 3 ? "warning" : "danger"}>{wContrast.toFixed(2)}:1</Pill>
            </div>
            <div className="p-3 rounded-xl flex items-center justify-between" style={{ background: t.surface2 }}>
              <span className="text-[12px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("intelligence.onBlack")}</span>
              <Pill tone={bContrast >= 4.5 ? "success" : bContrast >= 3 ? "warning" : "danger"}>{bContrast.toFixed(2)}:1</Pill>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: palette studio ============================== */
function PaletteCard({ color, index, colors, dispatch, onDragReorder, setInspectedHex }) {
  const { tr } = useI18n();
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(color.hex);
  useEffect(() => setVal(color.hex), [color.hex]);

  return (
    <div
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", String(index))}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { const from = Number(e.dataTransfer.getData("text/plain")); onDragReorder(from, index); }}
      className="group rounded-2xl overflow-hidden flex flex-col"
      style={{ border: `1px solid ${t.border}` }}
    >
      <div className="h-28 relative flex items-start justify-between p-2.5" style={{ background: color.hex }}>
        <span className="cursor-grab opacity-0 group-hover:opacity-70 transition-opacity p-1 rounded" style={{ background: "rgba(0,0,0,0.25)" }}>
          <GripVertical size={13} color="#fff" />
        </span>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={() => dispatch({ type: "TOGGLE_LOCK", id: color.id })} className="p-1.5 rounded-lg" style={{ background: "rgba(0,0,0,0.3)" }} aria-label={color.locked ? tr("palette.unlockColor") : tr("palette.lockColor")}>
            {color.locked ? <Lock size={12} color="#fff" /> : <Unlock size={12} color="#fff" />}
          </button>
          <button
            onClick={() => colors.length > 1 && dispatch({ type: "REMOVE", id: color.id })}
            className="p-1.5 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
            style={{ background: "rgba(0,0,0,0.3)" }}
            disabled={colors.length <= 1}
            title={colors.length <= 1 ? tr("palette.minOneHint") : tr("common.remove")}
          >
            <Trash2 size={12} color="#fff" />
          </button>
        </div>
      </div>
      <div className="p-3 flex items-center justify-between gap-2" style={{ background: t.surface }}>
        <div className="min-w-0">
          <div className="text-[12px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{colorDisplayName(color.hex, tr)}</div>
          {editing ? (
            <input
              autoFocus value={val} onChange={(e) => setVal(e.target.value)}
              onBlur={() => { const n = normalizeHex(val); if (n) dispatch({ type: "SET_HEX", id: color.id, hex: n }); setEditing(false); }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className="text-[11px] bg-transparent outline-none w-24" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}
            />
          ) : (
            <button onClick={() => { setVal(color.hex); setEditing(true); }} className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{color.hex}</button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <AdvancedColorPicker
            value={color.hex}
            swatches={colors.map((c) => c.hex)}
            size={26} rounded="rounded-lg"
            title={tr("palette.editColor")}
            onChange={(hex) => dispatch({ type: "SET_LIVE", colors: colors.map((c) => (c.id === color.id ? { ...c, hex } : c)) })}
            onCommit={(hex) => dispatch({ type: "SET_HEX", id: color.id, hex })}
          />
          <button onClick={() => setInspectedHex(color.hex)} className="p-1.5 rounded-lg" style={{ background: t.surface2 }} title={tr("dock.inspect")}>
            <Eye size={13} style={{ color: t.textTertiary }} />
          </button>
        </div>
      </div>
    </div>
  );
}

function SavePaletteModal({ colors, onClose, onSave }) {
  const t = useT();
  const { tr } = useI18n();
  const [name, setName] = useState("");
  return (
    <ModalShell onClose={onClose} width={420}>
      <div className="p-5">
        <h3 className="text-[15px] font-semibold mb-3" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("savepal.title")}</h3>
        <div className="flex gap-1.5 mb-4">
          {colors.map((c) => <div key={c.id} className="flex-1 h-10 rounded-lg" style={{ background: c.hex }} />)}
        </div>
        <input
          autoFocus value={name} onChange={(e) => setName(e.target.value)}
          placeholder={tr("savepal.placeholder")} onKeyDown={(e) => e.key === "Enter" && name.trim() && onSave(name.trim())}
          className="w-full px-3 py-2.5 rounded-lg outline-none text-[13px] mb-4"
          style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <div className="flex gap-2 justify-end">
          <Btn variant="ghost" onClick={onClose}>{tr("common.cancel")}</Btn>
          <Btn variant="primary" icon={Save} onClick={() => name.trim() && onSave(name.trim())}>{tr("common.save")}</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function ExportModal({ colors, onClose, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const hexList = colors.map((c) => c.hex);
  const formats = [
    { id: "css", label: "CSS variables", content: paletteToCss(hexList) },
    { id: "scss", label: "SCSS variables", content: paletteToScss(hexList) },
    { id: "tailwind", label: "Tailwind config", content: paletteToTailwind(hexList) },
    { id: "tokens", label: "Design Tokens", content: paletteToDesignTokens(hexList) },
    { id: "swift", label: "Swift", content: paletteToSwift(hexList) },
    { id: "android", label: "Android XML", content: paletteToAndroidXml(hexList) },
    { id: "gpl", label: "GIMP Palette", content: paletteToGpl(hexList) },
    { id: "json", label: "JSON", content: paletteToJson(hexList) },
    { id: "hex", label: "Plain hex list", content: hexList.join("\n") },
  ];
  const [fmt, setFmt] = useState("css");
  const active = formats.find((f) => f.id === fmt);
  const EXT = { tailwind: "js", json: "json", hex: "txt", tokens: "json", swift: "swift", android: "xml", gpl: "gpl" };
  return (
    <ModalShell onClose={onClose} width={520}>
      <div className="p-5">
        <h3 className="text-[15px] font-semibold mb-3" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("export.title")}</h3>
        <div className="flex gap-1.5 mb-3 flex-wrap">
          {formats.map((f) => (
            <button key={f.id} onClick={() => setFmt(f.id)} className="px-2.5 py-1 rounded-lg text-[12px]" style={{ background: fmt === f.id ? t.accent : t.surface2, color: fmt === f.id ? THEMES.dark.textPrimary : t.textSecondary, fontFamily: FONT_BODY }}>
              {f.label}
            </button>
          ))}
        </div>
        <pre className="text-[12px] rounded-xl p-3.5 mb-4 overflow-y-auto whitespace-pre-wrap break-all max-h-56" style={{ background: t.surface2, color: t.textPrimary, fontFamily: FONT_MONO }}>{active.content}</pre>
        <div className="flex gap-2 justify-end">
          <Btn variant="subtle" icon={Copy} onClick={() => { copyToClipboard(active.content); pushToast(tr("toast.copied"), "check"); }}>{tr("common.copy")}</Btn>
          <Btn variant="primary" icon={Download} onClick={() => { downloadTextFile(`verynie-palette.${EXT[fmt] || fmt}`, active.content); pushToast(tr("toast.downloaded"), "check"); }}>{tr("common.download")}</Btn>
        </div>
        <p className="text-[11px] mt-3" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("export.centerHint")}</p>
      </div>
    </ModalShell>
  );
}

/* ============================== settings (desktop only) ============================== */
// Manages AI provider API keys in the OS keychain (Keychain / Credential Manager /
// Secret Service, see src-tauri/src/commands/keys.rs). The key itself never comes
// back to this component after saving; only has/hasn't-got-a-key.
// Also hosts the desktop system preferences (close-to-tray, startup mode) that
// read/write the same tauri-plugin-store file the Rust side checks on the
// window close event, see src-tauri/src/lib.rs's CLOSE_TO_TRAY_KEY comment.

/* ============================== welcome (first run only) ============================== */
function WelcomeModal({ onDismiss, onGoTo }) {
  const t = useT();
  const { tr } = useI18n();
  const picks = NAV_ITEMS.filter((n) => OVERVIEW_QUICK_START.includes(n.id));

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.55)" }}>
      <div className="w-full max-w-[520px] rounded-3xl overflow-hidden" style={{ background: t.surface, border: `1px solid ${t.border}`, animation: "fadeIn 0.2s ease" }}>
        <div className="p-7 pb-6">
          <div className="mb-5"><BrandMark size={56} /></div>
          <h2 className="text-[21px] font-semibold leading-tight mb-2" style={{ fontFamily: FONT_DISPLAY, color: t.textPrimary }}>{tr("welcome.title")}</h2>
          <p className="text-[13.5px] leading-relaxed mb-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
            {tr("welcome.intro")}
          </p>
          <p className="text-[13.5px] leading-relaxed mb-6" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
            {tr("welcome.pick")}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-2">
            {picks.map((n) => (
              <button
                key={n.id}
                onClick={() => onGoTo(n.id)}
                className="text-left p-3.5 rounded-2xl transition-colors"
                style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = t.accent + "55")}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = t.borderSoft)}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-2.5" style={{ background: `${t.accent}18` }}>
                  <n.icon size={15} style={{ color: t.accent }} />
                </div>
                <div className="text-[12.5px] font-semibold mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(n.label)}</div>
                <div className="text-[11px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(n.desc)}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="px-7 py-4 flex items-center justify-between" style={{ background: t.surface2, borderTop: `1px solid ${t.borderSoft}` }}>
          <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("welcome.reopen")}</span>
          <Btn variant="primary" onClick={onDismiss}>{tr("welcome.start")}</Btn>
        </div>
      </div>
    </div>
  );
}

/* ============================== confirm dialog (destructive actions) ============================== */
function ConfirmModal({ title, body, confirmLabel, cancelLabel, danger = true, onConfirm, onCancel }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <ModalShell onClose={onCancel} width={420}>
      <div className="p-5">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: danger ? `${t.danger}18` : `${t.accent}18` }}>
            <AlertTriangle size={15} style={{ color: danger ? t.danger : t.accent }} />
          </div>
          <h3 className="text-[14.5px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{title}</h3>
        </div>
        <p className="text-[12.5px] leading-relaxed mb-5 ml-[42px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{body}</p>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={onCancel}>{cancelLabel || tr("common.cancel")}</Btn>
          <Btn variant={danger ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel || tr("common.delete")}</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function ApiKeyRow({ provider, label, hasKey, onSaved, onDeleted, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!value.trim() || busy) return;
    setBusy(true);
    try {
      await saveApiKey(provider, value.trim());
      setValue("");
      onSaved(provider);
      pushToast(tr("api.savedToast", { label }), "check");
    } catch (e) {
      pushToast(tr("api.saveFailed", { label }), "info");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await deleteApiKey(provider);
      onDeleted(provider);
      pushToast(tr("api.removedToast", { label }), "check");
    } catch (e) {
      pushToast(tr("api.removeFailed", { label }), "info");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{label}</span>
        {hasKey ? (
          <Pill tone="success" icon={ShieldCheck}>{tr("api.keySaved")}</Pill>
        ) : (
          <Pill tone="default">{tr("api.noKey")}</Pill>
        )}
      </div>
      <div className="flex gap-2">
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder={hasKey ? tr("api.replaceKey") : tr("api.pasteKey")}
          className="flex-1 px-3 py-2 rounded-lg outline-none text-[12.5px]"
          style={{ background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
        />
        <Btn variant="primary" onClick={save} disabled={busy || !value.trim()}>{tr("common.save")}</Btn>
        {hasKey && <Btn variant="ghost" icon={Trash} onClick={remove} disabled={busy} />}
      </div>
    </div>
  );
}

function BuiltinThemeCard({ th, active, onApply }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <button
      onClick={() => onApply(th)}
      className="w-full text-left p-2.5 rounded-xl transition-colors"
      style={{ background: t.surface2, border: `1px solid ${active ? t.accent : t.borderSoft}` }}
      onMouseEnter={(e) => { e.currentTarget.style.background = t.surfaceHover; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = t.surface2; }}
    >
      <div className="flex items-center gap-2 mb-1.5">
        <span className="flex h-5 rounded-md overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }}>
          <span className="w-5 h-5" style={{ background: th.tokens.canvas }} />
          <span className="w-5 h-5" style={{ background: th.tokens.primary }} />
          <span className="w-5 h-5" style={{ background: th.tokens.accent }} />
        </span>
        <span className="flex-1 text-[12px] font-semibold truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{th.name}</span>
        {active && <Check size={13} style={{ color: t.accent }} />}
      </div>
      <span className="text-[10px] uppercase tracking-[0.08em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
        {th.mode === "dark" ? tr("settings.themeDark") : tr("settings.themeLight")}
      </span>
    </button>
  );
}

function SettingsModal({ onClose, pushToast, onApplyBuiltin, override, lang, onSetLang }) {
  const t = useT();
  const { tr } = useI18n();
  const [status, setStatus] = useState({ anthropic: false, openai: false });
  const [loaded, setLoaded] = useState(false);

  const [closeToTray, setCloseToTray] = useState(false);
  const [startupMode, setStartupMode] = useState("off"); // "off" | "window" | "tray"
  const [systemLoaded, setSystemLoaded] = useState(false);
  const [systemBusy, setSystemBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listApiKeyStatus().then((rows) => {
      if (cancelled) return;
      const map = { anthropic: false, openai: false };
      rows.forEach((r) => { map[r.provider] = r.hasKey; });
      setStatus(map);
      setLoaded(true);
    }).catch(() => setLoaded(true));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isTauri()) { setSystemLoaded(true); return; }
    let cancelled = false;
    (async () => {
      try {
        const closeRes = await window.storage.get("prefs:closeToTray", false);
        const trayPrefRes = await window.storage.get("prefs:autostartTray", false);
        const storedTrayPref = trayPrefRes?.value === "true";
        const { enabled } = await getAutostartStatus(storedTrayPref);
        if (cancelled) return;
        setCloseToTray(closeRes?.value === "true");
        setStartupMode(enabled ? (storedTrayPref ? "tray" : "window") : "off");
      } catch (e) {
        // non-fatal, leave defaults if the OS-level check fails
      } finally {
        if (!cancelled) setSystemLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const markSaved = (provider) => setStatus((s) => ({ ...s, [provider]: true }));
  const markDeleted = (provider) => setStatus((s) => ({ ...s, [provider]: false }));

  const toggleCloseToTray = async (next) => {
    setCloseToTray(next);
    await window.storage.set("prefs:closeToTray", next ? "true" : "false", false);
  };

  // The two startup flavors are mutually exclusive: exactly one can be active.
  // Checking one unregisters the other's launch entry; turning one off while
  // the other is on would be ambiguous, so unchecking always disables both.
  const setStartup = async (mode) => {
    const next = startupMode === mode ? "off" : mode;
    setSystemBusy(true);
    try {
      if (startupMode !== "off") await setAutostart(false, false); // clear the previously registered variant first
      if (next !== "off") await setAutostart(true, next === "tray");
      await window.storage.set("prefs:autostartTray", next === "tray" ? "true" : "false", false);
      setStartupMode(next);
    } catch (e) {
      pushToast(tr("settings.startupFailed"), "info");
    } finally {
      setSystemBusy(false);
    }
  };

  const isActive = (th) => {
    if (!override) return false;
    return override.primary === th.tokens.primary && override.accent === th.tokens.accent && override.canvas === th.tokens.canvas;
  };

  return (
    <ModalShell onClose={onClose} width={580}>
      <div className="p-5 max-h-[82vh] overflow-y-auto">
        <div className="flex items-center gap-2 mb-1">
          <Settings size={16} style={{ color: t.textPrimary }} />
          <h3 className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("settings.title")}</h3>
        </div>
        <p className="text-[12px] mb-4" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("settings.aiKeysNote")}
        </p>
        {!loaded ? (
          <div className="py-8 flex justify-center"><Loader2 size={18} className="animate-spin" style={{ color: t.textTertiary }} /></div>
        ) : (
          <div className="space-y-2.5">
            <ApiKeyRow provider="anthropic" label="Anthropic" hasKey={status.anthropic} onSaved={markSaved} onDeleted={markDeleted} pushToast={pushToast} />
            <ApiKeyRow provider="openai" label="OpenAI" hasKey={status.openai} onSaved={markSaved} onDeleted={markDeleted} pushToast={pushToast} />

            <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tr("settings.localModels")}</span>
                <Pill tone="success" icon={ShieldCheck}>{tr("settings.noKeyNeeded")}</Pill>
              </div>
              <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                {tr("settings.localModelsNote")}
              </p>
              <div className="mt-2.5 space-y-1">
                <div className="text-[11px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{tr("settings.ollamaDefault")}</div>
                <div className="text-[11px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{tr("settings.lmstudioDefault")}</div>
              </div>
            </div>
          </div>
        )}

        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] mt-6 mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("settings.language")}</div>
        <div className="rounded-xl p-3.5 mb-4" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <p className="text-[11.5px] leading-relaxed mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("settings.languageHint")}
          </p>
          <div className="flex gap-2">
            {LANGS.map((l) => (
              <button
                key={l.id}
                onClick={() => onSetLang(l.id)}
                className="flex-1 px-3 py-2 rounded-lg text-[12.5px] font-medium"
                style={{
                  background: l.id === lang ? `${t.accent}1E` : t.surface,
                  border: `1px solid ${l.id === lang ? t.accent : t.borderSoft}`,
                  color: l.id === lang ? t.accent : t.textPrimary,
                  fontFamily: FONT_BODY,
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] mt-6 mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("settings.themes")}</div>
        <p className="text-[11.5px] leading-relaxed mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("settings.themesHint")}
        </p>
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] mb-1.5" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{tr("settings.themesMh3nj")}</div>
        <div className="grid grid-cols-2 gap-2 mb-3">
          {MH3NJ_THEMES.map((th) => (
            <BuiltinThemeCard key={th.id} th={th} active={isActive(th)} onApply={onApplyBuiltin} />
          ))}
        </div>
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] mb-1.5" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{tr("settings.themesBuiltin")}</div>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.map((th) => (
            <BuiltinThemeCard key={th.id} th={th} active={isActive(th)} onApply={onApplyBuiltin} />
          ))}
        </div>

        {isTauri() && (
          <>
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] mt-6 mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("settings.system")}</div>
            {!systemLoaded ? (
              <div className="py-6 flex justify-center"><Loader2 size={16} className="animate-spin" style={{ color: t.textTertiary }} /></div>
            ) : (
              <div className="rounded-xl px-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                <ToggleRow
                  label={tr("settings.closeToTray")}
                  hint={tr("settings.closeToTrayHint")}
                  checked={closeToTray}
                  onChange={toggleCloseToTray}
                  disabled={systemBusy}
                />
                <div style={{ borderTop: `1px solid ${t.borderSoft}` }} />
                <ToggleRow
                  label={tr("settings.runAtStartup")}
                  hint={tr("settings.runAtStartupHint")}
                  checked={startupMode === "window"}
                  onChange={() => setStartup("window")}
                  disabled={systemBusy}
                />
                <div style={{ borderTop: `1px solid ${t.borderSoft}` }} />
                <ToggleRow
                  label={tr("settings.runAtStartupTray")}
                  hint={tr("settings.runAtStartupTrayHint")}
                  checked={startupMode === "tray"}
                  onChange={() => setStartup("tray")}
                  disabled={systemBusy}
                />
              </div>
            )}
            <p className="text-[10.5px] mt-2 px-1" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("settings.startupExclusive")}
            </p>
          </>
        )}

        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] mt-6 mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("about.title")}</div>
        <div className="rounded-xl p-3.5 space-y-2" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("about.description")}</p>
          <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("about.developer")}</p>
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
              <span>{tr("about.version")}</span>
              <span style={{ fontFamily: FONT_MONO }}>{pkg.version}</span>
            </div>
            <div className="flex items-center justify-between text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
              <span>{tr("about.firstPublished")}</span>
              <span style={{ fontFamily: FONT_MONO }}>{tr("about.firstPublishedValue")}</span>
            </div>
            <div className="flex items-center justify-between text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
              <span>{tr("about.lastUpdated")}</span>
              <span style={{ fontFamily: FONT_MONO }}>{tr("about.lastUpdatedValue")}</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-4">
          <Btn variant="ghost" onClick={onClose}>{tr("common.close")}</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function PaletteTab({ colors, dispatch, harmonyType, setHarmonyType, savedPalettes, onSavePalette, onLoadPalette, onDeletePalette, setInspectedHex, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [showSave, setShowSave] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const onDragReorder = (from, to) => {
    if (from === to) return;
    const next = [...colors];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    dispatch({ type: "REORDER", colors: next });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("palette.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.palette")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Select value={harmonyType} onChange={setHarmonyType} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} />
          <Btn variant="subtle" icon={RefreshCw} onClick={() => dispatch({ type: "REGENERATE", harmonyType })}>{tr("palette.regenerate")}</Btn>
          <Btn variant="subtle" icon={Shuffle} onClick={() => dispatch({ type: "SHUFFLE" })}>{tr("palette.shuffle")}</Btn>
          <Btn variant="outline" icon={Save} onClick={() => setShowSave(true)}>{tr("common.save")}</Btn>
          <Btn variant="primary" icon={Download} onClick={() => setShowExport(true)}>{tr("common.export")}</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {colors.map((c, i) => (
          <PaletteCard key={c.id} color={c} index={i} colors={colors} dispatch={dispatch} onDragReorder={onDragReorder} setInspectedHex={setInspectedHex} />
        ))}
        {colors.length < 10 && (
        <button
          onClick={() => dispatch({ type: "ADD", hex: rgbToHex(hslToRgb({ h: Math.random() * 360, s: 60, l: 50 })) })}
          className="rounded-2xl flex flex-col items-center justify-center gap-2 min-h-[168px] transition-colors"
          style={{ border: `1.5px dashed ${t.border}`, color: t.textTertiary }}
        >
          <PlusCircle size={20} />
          <span className="text-[12px]" style={{ fontFamily: FONT_BODY }}>{tr("palette.addColor")}</span>
        </button>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("palette.savedCount", { n: savedPalettes.length })}</h2>
        </div>
        {savedPalettes.length === 0 ? (
          <EmptyState icon={FolderOpen} title={tr("palette.noSaved")} body={tr("palette.noSavedBody")} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedPalettes.map((sp) => (
              <div key={sp.id} className="rounded-2xl p-3.5" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="flex gap-1 mb-3">
                  {sp.colors.map((hex, i) => <div key={i} className="flex-1 h-9 first:rounded-l-lg last:rounded-r-lg" style={{ background: hex }} />)}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{sp.name}</span>
                  <div className="flex gap-1 shrink-0">
                    <IconBtn icon={Check} size={26} title={tr("palette.loadAsActive")} onClick={() => { onLoadPalette(sp.id); pushToast(tr("palette.loaded", { name: sp.name }), "check"); }} />
                    <IconBtn icon={Trash2} size={26} danger title={tr("common.delete")} onClick={() => onDeletePalette(sp.id)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showSave && <SavePaletteModal colors={colors} onClose={() => setShowSave(false)} onSave={(name) => { onSavePalette(name); setShowSave(false); pushToast(tr("toast.paletteSaved"), "check"); }} />}
      {showExport && <ExportModal colors={colors} onClose={() => setShowExport(false)} pushToast={pushToast} />}
    </div>
  );
}

/* ============================== tab: accessibility lab ============================== */
function ContrastMatrix({ colors }) {
  const t = useT();
  if (colors.length < 2) return null;
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid gap-1" style={{ gridTemplateColumns: `44px repeat(${colors.length}, 52px)` }}>
        <div />
        {colors.map((c) => <div key={c.id} className="h-9 rounded-md" style={{ background: c.hex, border: `1px solid ${t.borderSoft}` }} />)}
        {colors.map((rowC) => (
          <React.Fragment key={rowC.id}>
            <div className="h-11 rounded-md" style={{ background: rowC.hex, border: `1px solid ${t.borderSoft}` }} />
            {colors.map((colC) => {
              const ratio = contrastRatio(rowC.hex, colC.hex);
              return (
                <div key={colC.id} className="h-11 rounded-md flex items-center justify-center text-[10.5px] font-semibold" style={{ background: colC.hex, color: rowC.hex, fontFamily: FONT_MONO, opacity: rowC.id === colC.id ? 0.35 : 1 }}>
                  {ratio.toFixed(1)}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function WcagBadge({ label, pass }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: t.surface2 }}>
      <span className="text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{label}</span>
      {pass ? <Check size={14} style={{ color: t.success }} /> : <X size={14} style={{ color: t.danger }} />}
    </div>
  );
}

function AccessibilityTab({ colors, inspectedHex }) {
  const { tr } = useI18n();
  const t = useT();
  const [textColor, setTextColor] = useState(inspectedHex || colors[0]?.hex || "#111827");
  const [bgColor, setBgColor] = useState("#FFFFFF");
  const [cbType, setCbType] = useState("none");

  const ratio = contrastRatio(textColor, bgColor);
  const verdict = wcagVerdict(ratio);
  const apca = apcaContrast(textColor, bgColor);

  const ColorPicker = ({ label, value, onChange }) => (
    <div className="flex items-center gap-2.5">
      <AdvancedColorPicker value={value} onChange={onChange} swatches={colors.map((c) => c.hex)} size={40} rounded="rounded-xl" title={tr("common.pickColor")} />
      <div>
        <div className="text-[10.5px] uppercase tracking-wide mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{label}</div>
        <input
          value={value} onChange={(e) => { const n = normalizeHex(e.target.value); if (n) onChange(n); else onChange(e.target.value); }}
          className="text-[13px] bg-transparent outline-none w-24" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}
        />
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("a11y.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.accessibility")}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title={tr("a11y.contrastChecker")}>
          <div className="flex items-center justify-between mb-5">
            <ColorPicker label={tr("a11y.text")} value={textColor} onChange={setTextColor} />
            <IconBtn icon={Shuffle} title={tr("a11y.swap")} onClick={() => { setTextColor(bgColor); setBgColor(textColor); }} />
            <ColorPicker label={tr("a11y.background")} value={bgColor} onChange={setBgColor} />
          </div>

          <div className="rounded-2xl p-6 mb-4 text-center" style={{ background: bgColor }}>
            <div className="text-[26px] font-semibold mb-1" style={{ color: textColor, fontFamily: FONT_DISPLAY }}>{ratio.toFixed(2)}:1</div>
            <div className="text-[13px] mb-4" style={{ color: textColor, fontFamily: FONT_BODY, opacity: 0.85 }}>{tr("a11y.pangram")}</div>
            <button className="px-4 py-1.5 rounded-lg text-[12px] font-medium" style={{ background: textColor, color: bgColor, fontFamily: FONT_BODY }}>{tr("a11y.sampleButton")}</button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            <WcagBadge label={tr("a11y.aaNormal")} pass={verdict.normalAA} />
            <WcagBadge label={tr("a11y.aaaNormal")} pass={verdict.normalAAA} />
            <WcagBadge label={tr("a11y.aaLarge")} pass={verdict.largeAA} />
            <WcagBadge label={tr("a11y.aaaLarge")} pass={verdict.largeAAA} />
            <WcagBadge label={tr("a11y.uiComponents")} pass={verdict.uiAA} />
            <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: t.surface2 }}>
              <span className="text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("a11y.apcaLc")}</span>
              <span className="text-[12px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{apca.toFixed(0)}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 mb-3 px-0.5">
            <Info size={11} style={{ color: t.textTertiary }} />
            <p className="text-[11px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{apcaGuidance(apca, tr)}</p>
          </div>
          <p className="text-[10.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("a11y.apcaNote")}
          </p>
        </Panel>

        <div className="space-y-6">
          <Panel title={tr("a11y.scorecard")} eyebrow={tr("a11y.scorecardEyebrow")}>
            {(() => {
              const rows = colors.map((c) => ({
                hex: c.hex,
                onWhite: contrastRatio(c.hex, "#FFFFFF"),
                onBlack: contrastRatio(c.hex, "#000000"),
              }));
              const passWhite = rows.filter((r) => r.onWhite >= 4.5).length;
              const passBlack = rows.filter((r) => r.onBlack >= 4.5).length;
              return (
                <div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="rounded-xl p-3 text-center" style={{ background: t.surface2 }}>
                      <div className="text-[19px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{passWhite}/{rows.length}</div>
                      <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("a11y.passAAWhite")}</div>
                    </div>
                    <div className="rounded-xl p-3 text-center" style={{ background: t.surface2 }}>
                      <div className="text-[19px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{passBlack}/{rows.length}</div>
                      <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("a11y.passAABlack")}</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {rows.map((r) => (
                      <div key={r.hex} className="flex items-center gap-2 px-1">
                        <div className="w-5 h-5 rounded shrink-0" style={{ background: r.hex, border: `1px solid ${t.borderSoft}` }} />
                        <span className="text-[11px] flex-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{r.hex}</span>
                        <span className="text-[10.5px] font-medium" style={{ color: r.onWhite >= 4.5 ? t.success : t.danger, fontFamily: FONT_MONO }}>{r.onWhite.toFixed(1)} ⚪</span>
                        <span className="text-[10.5px] font-medium" style={{ color: r.onBlack >= 4.5 ? t.success : t.danger, fontFamily: FONT_MONO }}>{r.onBlack.toFixed(1)} ⚫</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </Panel>

          <Panel title={tr("a11y.matrix")} eyebrow={tr("a11y.contrastPairs")}>
            <ContrastMatrix colors={colors} />
          </Panel>

          <Panel title={tr("a11y.cbSim")} action={<Select value={cbType} onChange={setCbType} options={CB_OPTIONS.map((o) => ({ id: o.id, label: tr(o.label) }))} />}>
            <div className="flex gap-2">
              {colors.map((c) => (
                <div key={c.id} className="flex-1 text-center">
                  <div className="h-14 rounded-xl mb-1.5" style={{ background: simulateColorBlind(c.hex, cbType), border: `1px solid ${t.borderSoft}` }} />
                  <div className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{c.hex}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

/* ============================== tab: gradient studio ============================== */

/* A faint noise overlay, used to break up visible banding on wide, smooth
   ramps. The exact same trick video and print workflows use. */
const GRADIENT_NOISE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='140' height='140' filter='url(%23n)' opacity='0.55'/></svg>")`;

/** Keeps the blend-midpoint array the same length as the gaps between stops. */
function resizeHints(hints: number[], count: number): number[] {
  const out = hints.slice(0, count);
  while (out.length < count) out.push(0.5);
  return out;
}

/** The color a ramp shows at a given percentage, sampled as finely as needed. */
function colorAtPosition(spec: GradientSpec, pos: number): string {
  const samples = sampleGradient(sortedStops(spec), 101, spec.space);
  return samples[clamp(Math.round(pos), 0, 100)] || samples[0] || "#888888";
}

const GRADIENT_EXPORT_FORMATS = [
  { id: "css", label: "CSS" },
  { id: "tailwind", label: "Tailwind" },
  { id: "scss", label: "SCSS" },
  { id: "svg", label: "SVG" },
  { id: "json", label: "JSON" },
];

/**
 * The stop editor. Handles are draggable, clicking the empty part of the bar
 * drops a new stop in at that exact color, and the selected stop gets its own
 * row of controls below.
 */
function GradientStopBar({ spec, onChange, selectedId, onSelect }) {
  const { tr } = useI18n();
  const t = useT();
  const barRef = useRef(null);
  const dragRef = useRef(null);
  const sorted = sortedStops(spec);
  const previewCss = buildGradientCss(spec);

  const posFromEvent = (e) => {
    const rect = barRef.current.getBoundingClientRect();
    return clamp(((e.clientX - rect.left) / rect.width) * 100, 0, 100);
  };

  const startDrag = (stop) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = stop.id;
    onSelect(stop.id);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const moveDrag = (e) => {
    if (!dragRef.current) return;
    const pos = posFromEvent(e);
    onChange({ ...spec, stops: sorted.map((s) => (s.id === dragRef.current ? { ...s, pos } : s)) });
  };
  const endDrag = () => { dragRef.current = null; };

  const addStopAt = (e) => {
    if (e.target !== e.currentTarget) return;
    const pos = posFromEvent(e);
    const hex = colorAtPosition(spec, pos);
    const stop = makeStop(hex, pos, 1);
    const next = [...sorted, stop].sort((a, b) => a.pos - b.pos);
    const insertAt = next.findIndex((s) => s.id === stop.id);
    const hints = [...spec.hints];
    hints.splice(Math.max(0, insertAt - 1), 0, 0.5);
    onChange({ ...spec, stops: next, hints: resizeHints(hints, next.length - 1) });
    onSelect(stop.id);
  };

  return (
    <div>
      <div
        ref={barRef}
        onClick={addStopAt}
        className="h-14 rounded-xl mb-4 relative cursor-copy"
        style={{ background: previewCss, border: `1px solid ${t.borderSoft}` }}
        title={tr("gradient.clickToAdd")}
      >
        {spec.dither && (
          <div className="absolute inset-0 rounded-xl pointer-events-none" style={{ backgroundImage: GRADIENT_NOISE, opacity: 0.25, mixBlendMode: "overlay" }} />
        )}
      </div>

      <div className="relative h-6 mb-4">
        {sorted.map((s) => (
          <button
            key={s.id}
            onPointerDown={startDrag(s)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="absolute -translate-x-1/2 top-0 w-4 h-4 rounded-full touch-none cursor-ew-resize"
            style={{
              left: `${s.pos}%`,
              background: s.hex,
              opacity: s.alpha >= 0.999 ? 1 : 0.55 + s.alpha * 0.45,
              border: selectedId === s.id ? `2px solid ${t.accent}` : `2px solid ${t.surface}`,
              boxShadow: "0 1px 4px rgba(0,0,0,0.4)",
            }}
            title={tr("gradient.stopAt", { hex: s.hex, pos: s.pos.toFixed(1) })}
          />
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap mb-4">
        <Btn size="sm" variant="subtle" icon={MoveHorizontal} onClick={() => onChange({ ...spec, stops: distributeStops(sorted) })}>{tr("gradient.evenSpacing")}</Btn>
        <Btn size="sm" variant="subtle" icon={ArrowDownUp} onClick={() => onChange({ ...spec, stops: reverseStops(sorted), hints: [...spec.hints].reverse() })}>{tr("gradient.reverse")}</Btn>
        <Btn size="sm" variant="subtle" icon={ArrowLeftRight} onClick={() => onChange({ ...spec, stops: normalizeStops(sorted) })}>{tr("gradient.fitTo0to100")}</Btn>
        <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.nStops", { n: spec.stops.length })}</span>
      </div>

      <div className="space-y-1.5">
        {sorted.map((s, i) => (
          <div
            key={s.id}
            onClick={() => onSelect(s.id)}
            className="flex items-center gap-2.5 p-2 rounded-xl"
            style={{ background: selectedId === s.id ? t.surface2 : "transparent", border: `1px solid ${selectedId === s.id ? t.border : "transparent"}` }}
          >
            <AdvancedColorPicker
              value={s.hex}
              swatches={sorted.map((x) => x.hex)}
              size={26} rounded="rounded-lg"
              title={tr("gradient.stopN", { n: i + 1 })}
              onChange={(hex) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, hex } : x)) })}
            />
            <input
              type="number" min={0} max={100} step={0.5}
              value={Number(s.pos.toFixed(1))}
              onChange={(e) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, pos: clamp(Number(e.target.value), 0, 100) } : x)) })}
              className="w-16 px-1.5 py-1 rounded-md text-[11.5px] outline-none"
              style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
            />
            <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>%</span>
            <div className="flex items-center gap-2 flex-1 min-w-[130px]">
              <span className="text-[10px] uppercase tracking-wide shrink-0" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.alpha")}</span>
              <input
                type="range" min={0} max={100} value={Math.round(s.alpha * 100)}
                onChange={(e) => onChange({ ...spec, stops: sorted.map((x) => (x.id === s.id ? { ...x, alpha: Number(e.target.value) / 100 } : x)) })}
                className="flex-1"
              />
              <span className="text-[10.5px] w-8 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{Math.round(s.alpha * 100)}</span>
            </div>
            <IconBtn
              icon={Trash2} title={tr("gradient.removeStop")} size={24} danger
              disabled={spec.stops.length <= 2}
              onClick={(e) => {
                e.stopPropagation();
                if (spec.stops.length <= 2) return;
                const next = sorted.filter((x) => x.id !== s.id);
                onChange({ ...spec, stops: next, hints: resizeHints(spec.hints, next.length - 1) });
                onSelect(next[0]?.id || null);
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function GradientTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [spec, setSpec] = useState(() => makeSpec(colors.map((c) => c.hex)));
  const [selectedId, setSelectedId] = useState(null);
  const [format, setFormat] = useState("css");
  const [previewMode, setPreviewMode] = useState("fill");
  const [showText, setShowText] = useState(false);
  const [glass, setGlass] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [sampleCount, setSampleCount] = useState(6);

  const colorKey = colors.map((c) => c.hex).join(",");
  useEffect(() => {
    const next = makeSpec(colors.map((c) => c.hex));
    setSpec((prev) => ({ ...prev, stops: next.stops, hints: next.hints }));
    setSelectedId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorKey]);

  const sorted = sortedStops(spec);
  const gradientCss = buildGradientCss(spec);
  const advice = useMemo(() => analyzeGradient(spec), [JSON.stringify(spec.stops), spec.space, JSON.stringify(spec.hints), spec.type, spec.angle]);
  const bands = useMemo(() => visibleBandCount(spec), [JSON.stringify(spec.stops), spec.space]);
  const monoCss = useMemo(() => buildGradientCss(grayscaleSpec(spec)), [JSON.stringify(spec.stops), spec.space]);
  const samples = useMemo(() => paletteFromGradient(spec, sampleCount), [JSON.stringify(spec.stops), spec.space, sampleCount]);

  const exportText = () => {
    switch (format) {
      case "tailwind": return buildTailwindClass(spec);
      case "scss": return buildScss(spec);
      case "svg": return buildGradientSvg(spec);
      case "json": return buildJson(spec);
      default: return buildGradientDeclaration(spec);
    }
  };
  const text = exportText();

  const setHint = (index, value) => {
    const hints = [...spec.hints];
    hints[index] = value;
    setSpec({ ...spec, hints });
  };
  const applyEasingToAll = (value) => setSpec({ ...spec, hints: new Array(Math.max(1, sorted.length - 1)).fill(value) });

  const isRadial = spec.type.includes("radial");
  const isConic = spec.type.includes("conic");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.gradient")}</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("gradient.intro")}
          </p>
        </div>
        <Btn variant="subtle" icon={SwatchBook} onClick={() => setShowPresets(true)}>{tr("gradient.presets")}</Btn>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {GRADIENT_TYPES.map((g) => (
          <button
            key={g.id}
            onClick={() => setSpec({ ...spec, type: g.id as GradientType })}
            title={tr(`gradient.typeHint.${g.id}`)}
            className="px-3 py-1.5 rounded-lg text-[12px]"
            style={{
              background: spec.type === g.id ? t.accent : t.surface2,
              color: spec.type === g.id ? t.onAccent : t.textSecondary,
              border: `1px solid ${spec.type === g.id ? t.accent : t.borderSoft}`,
              fontFamily: FONT_BODY,
            }}
          >
            {tr(`gradient.type.${g.id}`)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${t.border}` }}>
            <div className="h-80 relative" style={{ background: gradientCss }}>
              {spec.dither && (
                <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: GRADIENT_NOISE, opacity: 0.28, mixBlendMode: "overlay" }} />
              )}
              {glass && (
                <div className="absolute inset-6 rounded-2xl" style={{ background: "rgba(255,255,255,0.14)", backdropFilter: "blur(18px)", border: "1px solid rgba(255,255,255,0.35)" }} />
              )}
              {showText && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <div className="text-[26px] font-bold mb-1" style={{ color: advice.textColor, fontFamily: FONT_DISPLAY }}>{tr("gradient.overlayHeadline")}</div>
                  <p className="text-[12.5px] max-w-xs" style={{ color: advice.textColor, opacity: 0.85, fontFamily: FONT_BODY }}>
                    {tr("gradient.overlayContrast", { v: advice.worstContrast.toFixed(2) })}
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 px-3 py-2 flex-wrap" style={{ background: t.surface, borderTop: `1px solid ${t.borderSoft}` }}>
              <span className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.preview")}</span>
              <SegButton
                options={[{ id: "fill", label: tr("gradient.previewFill") }, { id: "wheel", label: tr("gradient.previewWheel") }, { id: "card", label: tr("gradient.previewCard") }]}
                value={previewMode} onChange={setPreviewMode}
              />
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} /> {tr("gradient.textSample")}
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={glass} onChange={(e) => setGlass(e.target.checked)} /> {tr("gradient.glassPanel")}
              </label>
              <label className="flex items-center gap-1.5 text-[11.5px] cursor-pointer" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                <input type="checkbox" checked={spec.dither} onChange={(e) => setSpec({ ...spec, dither: e.target.checked })} /> {tr("gradient.dither")}
              </label>
            </div>
          </div>

          {previewMode === "wheel" && (
            <Panel title={tr("gradient.wheelTitle")} eyebrow={tr("gradient.wheelEyebrow")}>
              <div className="h-52 rounded-2xl" style={{ background: gradientCss, borderRadius: "50%", border: `1px solid ${t.borderSoft}` }} />
            </Panel>
          )}
          {previewMode === "card" && (
            <Panel title={tr("gradient.cardTitle")} eyebrow={tr("gradient.cardEyebrow")}>
              <div className="rounded-2xl p-6" style={{ background: gradientCss, border: `1px solid ${t.borderSoft}` }}>
                <div className="text-[11px] font-semibold mb-2" style={{ color: advice.textColor, opacity: 0.8, fontFamily: FONT_MONO }}>
                  {tr("gradient.cardFeatured")}
                </div>
                <div className="text-[20px] font-semibold mb-2" style={{ color: advice.textColor, fontFamily: FONT_DISPLAY }}>{tr("gradient.cardHeadline")}</div>
                <p className="text-[12.5px] max-w-md mb-4" style={{ color: advice.textColor, opacity: 0.86, fontFamily: FONT_BODY }}>
                  {tr("gradient.cardBody")}
                </p>
                <span className="inline-block px-4 py-2 rounded-xl text-[12.5px] font-medium" style={{ background: advice.textColor, color: advice.textColor === "#FFFFFF" ? "#0A0D14" : "#FFFFFF", fontFamily: FONT_BODY }}>
                  {tr("gradient.cardButton")}
                </span>
              </div>
            </Panel>
          )}

          <Panel title={tr("gradient.stops")} eyebrow={tr("gradient.stopsEyebrow")}>
            <GradientStopBar spec={spec} onChange={setSpec} selectedId={selectedId} onSelect={setSelectedId} />
          </Panel>

          {sorted.length > 2 && (
            <Panel title={tr("gradient.blendMidpoints")} eyebrow={tr("gradient.blendEyebrow")}>
              <div className="space-y-3">
                {sorted.slice(0, -1).map((s, i) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 w-28 shrink-0">
                      <div style={{ width: 14, height: 14, borderRadius: 4, background: s.hex, border: `1px solid ${t.borderSoft}` }} />
                      <ArrowRight size={11} style={{ color: t.textTertiary }} />
                      <div style={{ width: 14, height: 14, borderRadius: 4, background: sorted[i + 1].hex, border: `1px solid ${t.borderSoft}` }} />
                    </div>
                    <input
                      type="range" min={10} max={90} value={Math.round((spec.hints[i] ?? 0.5) * 100)}
                      onChange={(e) => setHint(i, Number(e.target.value) / 100)}
                      className="flex-1"
                    />
                    <span className="text-[11px] w-10 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{Math.round((spec.hints[i] ?? 0.5) * 100)}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {HINT_EASINGS.map((e) => (
                  <Btn key={e.id} size="sm" variant="subtle" title={tr(`gradient.easeHint.${e.id}`)} onClick={() => applyEasingToAll(e.value)}>{tr(`gradient.ease.${e.id}`)}</Btn>
                ))}
              </div>
            </Panel>
          )}

          <Panel title={tr("gradient.monochrome")} eyebrow={tr("gradient.monochromeEyebrow")}>
            <div className="h-12 rounded-xl mb-2" style={{ background: monoCss, border: `1px solid ${t.borderSoft}` }} />
            <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("gradient.monochromeNote")}
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title={tr("gradient.geometry")}>
            <div className="space-y-4">
              {(spec.type === "linear" || isConic) && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{isConic ? tr("gradient.startAngle") : tr("gradient.angle")}</span>
                    <span className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{spec.angle} deg</span>
                  </div>
                  <input type="range" min={0} max={360} value={spec.angle} onChange={(e) => setSpec({ ...spec, angle: Number(e.target.value) })} className="w-full" />
                  {!isConic && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {LINEAR_DIRECTIONS.map((d) => (
                        <button
                          key={d.id} onClick={() => setSpec({ ...spec, angle: d.angle })}
                          className="px-2 py-1 rounded-md text-[10.5px]"
                          style={{ background: spec.angle === d.angle ? t.surface2 : "transparent", color: t.textTertiary, border: `1px solid ${t.borderSoft}`, fontFamily: FONT_MONO }}
                        >
                          {tr(`gradient.dir.${d.id}`)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(isRadial || isConic) && (
                <>
                  <div>
                    <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.center")}</div>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <div className="text-[10px] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>X {spec.centerX}%</div>
                        <input type="range" min={-20} max={120} value={spec.centerX} onChange={(e) => setSpec({ ...spec, centerX: Number(e.target.value) })} className="w-full" />
                      </div>
                      <div className="flex-1">
                        <div className="text-[10px] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>Y {spec.centerY}%</div>
                        <input type="range" min={-20} max={120} value={spec.centerY} onChange={(e) => setSpec({ ...spec, centerY: Number(e.target.value) })} className="w-full" />
                      </div>
                    </div>
                  </div>
                  {isRadial && (
                    <>
                      <div>
                        <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.shape")}</div>
                        <SegButton options={RADIAL_SHAPES.map((s) => ({ id: s.id, label: tr(`gradient.shape.${s.id}`) }))} value={spec.radialShape} onChange={(v) => setSpec({ ...spec, radialShape: v })} />
                      </div>
                      <div>
                        <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.size")}</div>
                        <Select value={spec.radialSize} onChange={(v) => setSpec({ ...spec, radialSize: v })} options={RADIAL_SIZES.map((s) => ({ id: s.id, label: tr(`gradient.size.${s.id}`) }))} style={{ width: "100%" }} />
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </Panel>

          <Panel title={tr("gradient.interpolation")} eyebrow={tr("gradient.interpolationEyebrow")}>
            <div className="space-y-1.5">
              {GRADIENT_SPACES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSpec({ ...spec, space: s.id as InterpSpace })}
                  className="w-full text-left px-2.5 py-2 rounded-lg"
                  style={{ background: spec.space === s.id ? t.surface2 : "transparent", border: `1px solid ${spec.space === s.id ? t.border : "transparent"}` }}
                >
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tr(`gradient.space.${s.id}`)}</div>
                  <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`gradient.spaceHint.${s.id}`)}</div>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.precision")}</span>
              <input
                type="range" min={0} max={3} value={spec.precision}
                onChange={(e) => setSpec({ ...spec, precision: Number(e.target.value) })}
                className="flex-1"
              />
              <span className="text-[11px] w-12 text-right" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{spec.precision} dp</span>
            </div>
            <p className="text-[10.5px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("gradient.precisionNote")}
            </p>
          </Panel>

          <Panel title={tr("gradient.readingRamp")}>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("gradient.safeTextColor")}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{advice.textColor}</span>
                  <div style={{ width: 18, height: 18, borderRadius: 5, background: advice.textColor, border: `1px solid ${t.borderSoft}` }} />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("gradient.worstContrast")}</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{advice.worstContrast.toFixed(2)}:1</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("gradient.stopEvenness")}</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{Math.round(advice.evenness)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("gradient.visibleBands")}</span>
                <span className="text-[11.5px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{bands}</span>
              </div>
              <p className="text-[11.5px] leading-relaxed pt-1.5" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{advice.note}</p>
              {bands < 12 && !advice.flat && (
                <p className="text-[11px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                  {tr("gradient.bandsNote")}
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title={tr("gradient.fromRamp")}
            action={<Btn size="sm" variant="subtle" icon={Copy} onClick={() => { copyToClipboard(samples.join("\n")); pushToast(tr("gradient.samplesCopied"), "check"); }}>{tr("common.copy")}</Btn>}
          >
            <div className="flex items-center gap-2 mb-2.5">
              <input type="range" min={3} max={12} value={sampleCount} onChange={(e) => setSampleCount(Number(e.target.value))} className="flex-1" />
              <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("gradient.nColors", { n: sampleCount })}</span>
            </div>
            <div className="flex rounded-lg overflow-hidden mb-2" style={{ border: `1px solid ${t.borderSoft}` }}>
              {samples.map((hex, i) => <div key={i} className="flex-1 h-9" style={{ background: hex }} title={hex} />)}
            </div>
            <div className="text-[10.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{samples.join("  ")}</div>
          </Panel>

          <Panel
            title={tr("common.export")}
            action={<IconBtn icon={Copy} title={tr("common.copy")} onClick={() => { copyToClipboard(text); pushToast(tr("common.copied"), "check"); }} />}
          >
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {GRADIENT_EXPORT_FORMATS.map((f) => (
                <button
                  key={f.id} onClick={() => setFormat(f.id)}
                  className="px-2.5 py-1 rounded-md text-[11px]"
                  style={{ background: format === f.id ? t.accent : t.surface2, color: format === f.id ? t.onAccent : t.textSecondary, border: `1px solid ${format === f.id ? t.accent : t.borderSoft}`, fontFamily: FONT_MONO }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <pre className="text-[10.5px] rounded-lg p-2.5 whitespace-pre-wrap break-all max-h-44 overflow-y-auto" style={{ background: t.surface2, color: t.textPrimary, fontFamily: FONT_MONO }}>{text}</pre>
            <div className="flex gap-2 mt-2.5">
              <Btn
                size="sm" variant="primary" icon={Download} full
                onClick={() => downloadDataUrl("verynie-gradient.png", renderGradientToDataUrl(spec, 1200, 1200))}
              >
                {tr("gradient.saveAsPng")}
              </Btn>
            </div>
            {format === "svg" && isConic && (
              <p className="text-[10.5px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                {tr("gradient.svgConicNote")}
              </p>
            )}
          </Panel>
        </div>
      </div>

      {showPresets && (
        <ModalShell onClose={() => setShowPresets(false)} width={620}>
          <div className="p-5">
            <h3 className="text-[15px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("gradient.presetsTitle")}</h3>
            <p className="text-[12px] mb-4" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("gradient.presetsNote")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GRADIENT_PRESETS.map((p) => {
                const spec2 = specFromPreset(p);
                return (
                  <button
                    key={p.id}
                    onClick={() => { setSpec({ ...spec2, dither: spec.dither, precision: spec.precision }); setSelectedId(null); setShowPresets(false); pushToast(tr("gradient.presetApplied", { name: tr(`gradient.preset.${p.id}`) }), "check"); }}
                    className="text-left rounded-xl overflow-hidden"
                    style={{ border: `1px solid ${t.borderSoft}` }}
                  >
                    <div className="h-16" style={{ background: buildGradientCss(spec2) }} />
                    <div className="p-2.5">
                      <div className="text-[12.5px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tr(`gradient.preset.${p.id}`)}</div>
                      <div className="text-[11px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`gradient.presetBlurb.${p.id}`)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
/* ============================== tab: extract ============================== */
function ExtractTab({ dispatch, pushToast, assets, presetImage }) {
  const { tr } = useI18n();
  const t = useT();
  const [imgSrc, setImgSrc] = useState(null);
  const [extracted, setExtracted] = useState([]);
  const [count, setCount] = useState("6");
  const [algo, setAlgo] = useState<ExtractMethod>("kmeans");
  const [usedAlgo, setUsedAlgo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fullRes, setFullRes] = useState(false);
  const canvasRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (presetImage) { setImgSrc(presetImage); setExtracted([]); }
  }, [presetImage]);

  const handleFile = (file) => {
    if (!file || !file.type || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => { setImgSrc(e.target.result); setExtracted([]); };
    reader.readAsDataURL(file);
  };

  // Full-resolution path: the native color engine (src-tauri/src/color/extract.rs)
  // decodes and analyzes the actual source image, not a 180px thumbnail, see that
  // file's header comment. imgSrc is already a data URL (from readAsDataURL above,
  // or from Assets), so the base64 payload is just what's after the first comma,
  // no re-encoding needed.
  const runExtractionNative = async () => {
    setLoading(true);
    try {
      const base64 = imgSrc.slice(imgSrc.indexOf(",") + 1);
      const result = await extractPaletteNative(base64, algo, Number(count));
      setExtracted(result);
      setUsedAlgo(algo);
    } catch (e) {
      pushToast(tr("extract.fullResFailed"), "info");
    } finally {
      setLoading(false);
    }
  };

  const runExtraction = () => {
    if (!imgSrc) return;
    if (fullRes && isTauri()) { runExtractionNative(); return; }
    if (!canvasRef.current) return;
    setLoading(true);
    const img = new Image();
    img.onload = () => {
      const maxDim = 180;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = canvasRef.current;
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const result = algo === "kmeans" ? extractColorsKMeans(data, Number(count)) : extractColorsFromImageData(data, Number(count));
      setExtracted(result);
      setUsedAlgo(algo);
      setLoading(false);
    };
    img.onerror = () => setLoading(false);
    img.src = imgSrc;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("extract.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.extract")}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title={tr("extract.sourceImage")}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
            onClick={() => fileRef.current && fileRef.current.click()}
            className="rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors overflow-hidden"
            style={{ minHeight: 260, border: `1.5px dashed ${dragOver ? t.accent : t.border}`, background: dragOver ? `${t.accent}0D` : "transparent" }}
          >
            {imgSrc ? (
              <img src={imgSrc} alt="" className="max-h-60 w-full object-contain p-4" />
            ) : (
              <EmptyState icon={ImageIcon} title={tr("extract.dropTitle")} body={tr("extract.dropBody")} />
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
          <canvas ref={canvasRef} className="hidden" />
          {assets && assets.length > 0 && (
            <div className="mt-3">
              <div className="text-[10.5px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("extract.fromAssets")}</div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {assets.map((a) => (
                  <button key={a.id} onClick={() => { setImgSrc(a.dataUrl); setExtracted([]); }} title={a.name} className="shrink-0 w-12 h-12 rounded-lg overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }}>
                    <img src={a.dataUrl} alt={a.name} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {imgSrc && (
            <div className="space-y-2.5 mt-4">
              <div className="flex items-center gap-2">
                <span className="text-[11px] uppercase tracking-wide shrink-0" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("extract.method")}</span>
                <SegButton options={[{ id: "kmeans", label: tr("extract.methodKmeans") }, { id: "frequency", label: tr("extract.methodFrequency") }]} value={algo} onChange={setAlgo} />
              </div>
              {isTauri() && (
                <ToggleRow
                  label={tr("extract.fullRes")}
                  hint={tr("extract.fullResHint")}
                  checked={fullRes}
                  onChange={setFullRes}
                />
              )}
              <div className="flex items-center gap-2">
                <Select value={count} onChange={setCount} options={[4, 5, 6, 7, 8].map((n) => ({ id: String(n), label: tr("extract.nColors", { n }) }))} />
                <Btn variant="primary" icon={loading ? Loader2 : Pipette} onClick={runExtraction} disabled={loading}>{loading ? tr("extract.extracting") : tr("extract.extractColors")}</Btn>
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title={tr("extract.extractedPalette")}
          action={extracted.length > 0 && (
            <Btn size="sm" variant="primary" icon={Check} onClick={() => { dispatch({ type: "REPLACE_ALL", colors: extracted }); pushToast(tr("toast.appliedToPalette"), "check"); }}>
              {tr("extract.useAsPalette")}
            </Btn>
          )}
        >
          {extracted.length === 0 ? (
            <EmptyState icon={Pipette} title={tr("extract.noneTitle")} body={tr("extract.noneBody")} />
          ) : (
            <div>
              <div className="grid grid-cols-3 gap-2.5 mb-3">
                {extracted.map((hex, i) => (
                  <div key={i}>
                    <div className="h-20 rounded-xl mb-1.5" style={{ background: hex, border: `1px solid ${t.borderSoft}` }} />
                    <div className="text-[11px] text-center" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{hex}</div>
                  </div>
                ))}
              </div>
              <p className="text-[10.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                {usedAlgo === "kmeans" ? tr("extract.kmeansNote") : tr("extract.frequencyNote")}
              </p>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: asset library ============================== */
function AssetCard({ asset, onRename, onTag, onDelete, onExtract, onDownload }) {
  const { tr } = useI18n();
  const t = useT();
  const [name, setName] = useState(asset.name);
  const [tagDraft, setTagDraft] = useState("");

  const commitName = () => { if (name.trim() && name.trim() !== asset.name) onRename(asset.id, name.trim()); else setName(asset.name); };
  const addTag = () => {
    const tag = tagDraft.trim();
    if (tag && !asset.tags.includes(tag)) onTag(asset.id, [...asset.tags, tag]);
    setTagDraft("");
  };
  const removeTag = (tag) => onTag(asset.id, asset.tags.filter((x) => x !== tag));

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${t.border}` }}>
      <div className="h-28 flex items-center justify-center" style={{ background: t.surface2 }}>
        <img src={asset.dataUrl} alt={asset.name} className="max-h-full max-w-full object-contain" />
      </div>
      <div className="p-3" style={{ background: t.surface }}>
        <input
          value={name} onChange={(e) => setName(e.target.value)} onBlur={commitName} onKeyDown={(e) => e.key === "Enter" && commitName()}
          className="w-full bg-transparent outline-none text-[13px] font-medium mb-1.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <div className="flex flex-wrap gap-1 mb-2 min-h-[20px]">
          {asset.tags.map((tag) => (
            <button key={tag} onClick={() => removeTag(tag)} className="text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-1" style={{ background: t.surface2, color: t.textSecondary, fontFamily: FONT_BODY }}>
              {tag}<X size={9} />
            </button>
          ))}
        </div>
        <input
          value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTag()} onBlur={addTag}
          placeholder={tr("assets.addTag")} className="w-full bg-transparent outline-none text-[11px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY, borderBottom: `1px dashed ${t.borderSoft}` }}
        />
        <div className="flex items-center gap-1">
          <IconBtn icon={Pipette} title={tr("assets.extractPalette")} size={28} onClick={() => onExtract(asset.dataUrl)} />
          <IconBtn icon={Download} title={tr("common.download")} size={28} onClick={() => onDownload(asset)} />
          <IconBtn icon={Trash2} title={tr("common.delete")} size={28} danger onClick={() => onDelete(asset.id)} />
        </div>
      </div>
    </div>
  );
}

function AssetsTab({ assets, onAdd, onRename, onTag, onDelete, onExtract, onQuickAddLogo }) {
  const { tr } = useI18n();
  const t = useT();
  const [query, setQuery] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return assets;
    return assets.filter((a) => a.name.toLowerCase().includes(q) || a.tags.some((tag) => tag.toLowerCase().includes(q)));
  }, [assets, query]);

  const onDownload = (asset) => downloadDataUrl(`${asset.name.trim().toLowerCase().replace(/\s+/g, "-") || "asset"}.png`, asset.dataUrl);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("nav.assets")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("assets.title")}</h1>
          <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("assets.intro")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn variant="subtle" size="sm" icon={Images} onClick={() => onQuickAddLogo()}>{tr("assets.addLogo")}</Btn>
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); onAdd(Array.from(e.dataTransfer.files || [])); }}
        onClick={() => fileRef.current && fileRef.current.click()}
        className="rounded-2xl flex items-center justify-center cursor-pointer transition-colors py-6"
        style={{ border: `1.5px dashed ${dragOver ? t.accent : t.border}`, background: dragOver ? `${t.accent}0D` : "transparent" }}
      >
        <div className="flex items-center gap-2 text-[13px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          <Upload size={15} /> {tr("assets.dropHint")}
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onAdd(Array.from(e.target.files || []))} />
      </div>

      {assets.length > 0 && (
        <div className="flex items-center gap-2">
          <Search size={14} style={{ color: t.textTertiary }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("assets.filterPlaceholder")} className="flex-1 bg-transparent outline-none text-[13px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }} />
          <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{filtered.length} / {assets.length}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={Images} title={assets.length === 0 ? tr("assets.empty") : tr("assets.noMatches")} body={assets.length === 0 ? tr("assets.emptyBody") : tr("assets.noMatchesBody")} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {filtered.map((a) => (
            <AssetCard key={a.id} asset={a} onRename={onRename} onTag={onTag} onDelete={onDelete} onExtract={onExtract} onDownload={onDownload} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================== tab: typography ============================== */
const FONT_PAIRINGS = [
  { id: "verynie", category: "Brand", display: "Bricolage Grotesque", body: "IBM Plex Sans", mono: "IBM Plex Mono", note: "fonts.note.verynie" },
  { id: "technical", category: "Technical", display: "Space Grotesk", body: "IBM Plex Sans", mono: "IBM Plex Mono" },
  { id: "editorial", category: "Editorial", display: "Fraunces", body: "Newsreader" },
  { id: "luxury", category: "Luxury", display: "Instrument Serif", body: "Inter" },
  { id: "bold", category: "Bold", display: "Unbounded", body: "Manrope" },
  { id: "minimal", category: "Minimal", display: "Outfit", body: "Work Sans" },
  { id: "classic", category: "Classic", display: "PT Serif", body: "PT Sans" },
  { id: "friendly", category: "Friendly", display: "Quicksand", body: "Nunito Sans" },
  { id: "elegant", category: "Elegant", display: "Cormorant Garamond", body: "Karla" },
  { id: "saas", category: "SaaS", display: "Sora", body: "DM Sans" },
];

function FontsTab({ colors }) {
  const { tr } = useI18n();
  const t = useT();
  const [selectedId, setSelectedId] = useState(FONT_PAIRINGS[0].id);
  const [category, setCategory] = useState("All");
  const selected = FONT_PAIRINGS.find((p) => p.id === selectedId) || FONT_PAIRINGS[0];

  useEffect(() => {
    ensureGoogleFont([selected.display, selected.body, selected.mono]);
  }, [selectedId]);

  const categories = ["All", ...Array.from(new Set(FONT_PAIRINGS.map((p) => p.category)))];
  const filtered = category === "All" ? FONT_PAIRINGS : FONT_PAIRINGS.filter((p) => p.category === category);

  const primary = colors[0]?.hex || t.primary;
  const accent = colors[1]?.hex || t.accent;

  const fams = [selected.display, selected.body, selected.mono].filter(Boolean);
  const cssSnippet = `font-family: '${selected.display}', sans-serif; /* headings */\nfont-family: '${selected.body}', sans-serif; /* body */${selected.mono ? `\nfont-family: '${selected.mono}', monospace; /* data */` : ""}`;
  const linkSnippet = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fams.map((f) => encodeURIComponent(f).replace(/%20/g, "+")).join("&family=")}:wght@400;600;700&display=swap">`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("fonts.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("fonts.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("fonts.intro")}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c} onClick={() => setCategory(c)}
            className="text-[11.5px] px-2.5 py-1.5 rounded-full transition-colors"
            style={{ background: category === c ? t.accent : t.surface2, color: category === c ? t.onAccent : t.textSecondary, fontFamily: FONT_BODY }}
          >
            {tr(`fonts.cat.${c.toLowerCase()}`)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
          {filtered.map((p) => (
            <button
              key={p.id} onClick={() => setSelectedId(p.id)}
              className="w-full text-left p-3 rounded-xl transition-colors"
              style={{ background: selectedId === p.id ? `${t.accent}14` : t.surface, border: `1px solid ${selectedId === p.id ? t.accent + "66" : t.border}` }}
            >
              <div className="text-[9.5px] uppercase tracking-wide mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(`fonts.cat.${p.category.toLowerCase()}`)}</div>
              <div className="text-[13px] font-medium" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{p.display}</div>
              <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>+ {p.body}</div>
            </button>
          ))}
        </div>

        <Panel title={tr("fonts.livePreview")} action={<Pill tone="accent">{tr(`fonts.cat.${selected.category.toLowerCase()}`)}</Pill>}>
          <div className="rounded-2xl p-8 mb-5" style={{ background: t.canvas, border: `1px solid ${t.border}` }}>
            <div style={{ fontFamily: `'${selected.display}', sans-serif`, color: primary, fontSize: 32, fontWeight: 700, lineHeight: 1.15, marginBottom: 12 }}>
              {tr("fonts.specimenTitle")}
            </div>
            <div style={{ fontFamily: `'${selected.body}', sans-serif`, color: t.textSecondary, fontSize: 14.5, lineHeight: 1.65, maxWidth: 520, marginBottom: selected.mono ? 16 : 0 }}>
              {tr("fonts.specimenBody")}
            </div>
            {selected.mono && (
              <div style={{ fontFamily: `'${selected.mono}', monospace`, color: accent, fontSize: 12.5 }}>
                --primary: {primary};  --accent: {accent};
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mb-4">
            <div className="rounded-lg p-3" style={{ background: t.surface2 }}>
              <div className="text-[10px] uppercase tracking-wide mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("fonts.display")}</div>
              <div className="text-[15px]" style={{ color: t.textPrimary, fontFamily: `'${selected.display}', sans-serif` }}>{selected.display}</div>
            </div>
            <div className="rounded-lg p-3" style={{ background: t.surface2 }}>
              <div className="text-[10px] uppercase tracking-wide mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("fonts.body")}</div>
              <div className="text-[15px]" style={{ color: t.textPrimary, fontFamily: `'${selected.body}', sans-serif` }}>{selected.body}</div>
            </div>
          </div>
          {selected.note && <p className="text-[11.5px] mb-4" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(selected.note)}</p>}
          <div className="flex flex-wrap gap-2">
            <Btn variant="subtle" size="sm" icon={Copy} onClick={() => copyToClipboard(cssSnippet)}>{tr("fonts.copyCss")}</Btn>
            <Btn variant="subtle" size="sm" icon={Copy} onClick={() => copyToClipboard(linkSnippet)}>{tr("fonts.copyLink")}</Btn>
          </div>
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: plugins ============================== */
const STARTER_PLUGINS = [
  {
    id: "invert", name: "Invert lightness",
    code: `function run(palette, utils) {\n  return palette.map((c) => {\n    const { h, s, l } = utils.rgbToHsl(utils.hexToRgb(c.hex));\n    return utils.rgbToHex(utils.hslToRgb({ h, s, l: 100 - l }));\n  });\n}`,
  },
  {
    id: "grayscale", name: "Grayscale",
    code: `function run(palette, utils) {\n  return palette.map((c) => {\n    const { r, g, b } = utils.hexToRgb(c.hex);\n    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);\n    return utils.rgbToHex({ r: gray, g: gray, b: gray });\n  });\n}`,
  },
  {
    id: "sortLight", name: "Sort by lightness",
    code: `function run(palette, utils) {\n  return [...palette]\n    .sort((a, b) => utils.rgbToHsl(utils.hexToRgb(a.hex)).l - utils.rgbToHsl(utils.hexToRgb(b.hex)).l)\n    .map((c) => c.hex);\n}`,
  },
  {
    id: "average", name: "Average color",
    code: `function run(palette, utils) {\n  const rgbs = palette.map((c) => utils.hexToRgb(c.hex));\n  const avg = {\n    r: rgbs.reduce((s, c) => s + c.r, 0) / rgbs.length,\n    g: rgbs.reduce((s, c) => s + c.g, 0) / rgbs.length,\n    b: rgbs.reduce((s, c) => s + c.b, 0) / rgbs.length,\n  };\n  return utils.rgbToHex(avg);\n}`,
  },
  {
    id: "loudest", name: "Most saturated color",
    code: `function run(palette, utils) {\n  return [...palette].sort((a, b) =>\n    utils.rgbToHsl(utils.hexToRgb(b.hex)).s - utils.rgbToHsl(utils.hexToRgb(a.hex)).s\n  )[0].hex;\n}`,
  },
];

function isHexArray(arr) {
  return Array.isArray(arr) && arr.length > 0 && arr.every((v) => typeof v === "string" && isValidHex(v));
}

function runPlugin(code, colors) {
  try {
    const utils = { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, rgbToHsv, rgbToCmyk, contrastRatio, deltaEHex, colorDisplayName };
    const palette = colors.map((c) => ({ hex: c.hex, locked: c.locked }));
    // eslint-disable-next-line no-new-func
    const fn = new Function("palette", "utils", `"use strict";\n${code}\nreturn run(palette, utils);`);
    const result = fn(palette, utils);
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  }
}

function safeStringify(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch (e) {
    return String(value);
  }
}

function PluginsTab({ colors, savedPlugins, onSavePlugin, onDeletePlugin, onApplyResult, onTogglePin }) {
  const { tr } = useI18n();
  const t = useT();
  const [code, setCode] = useState(STARTER_PLUGINS[0].code);
  const [name, setName] = useState(STARTER_PLUGINS[0].name);
  const [output, setOutput] = useState(null);

  const run = () => setOutput(runPlugin(code, colors));
  const load = (p) => { setCode(p.code); setName(p.name); setOutput(null); };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("plugins.api")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("plugins.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("plugins.intro1")} <code style={{ fontFamily: FONT_MONO }}>run(palette, utils)</code>,
          <code style={{ fontFamily: FONT_MONO }}>palette</code> {tr("plugins.introPalette")} <code style={{ fontFamily: FONT_MONO }}>[{"{"} hex, locked {"}"}]</code> {tr("plugins.introAnd")}
          <code style={{ fontFamily: FONT_MONO }}>utils</code> {tr("plugins.introUtils")} <code style={{ fontFamily: FONT_MONO }}>new Function</code>.
          {tr("plugins.introTrust")}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {STARTER_PLUGINS.map((p) => (
          <button
            key={p.id} onClick={() => load(p)}
            className="text-[11.5px] px-2.5 py-1.5 rounded-full transition-colors"
            style={{ background: t.surface2, color: t.textSecondary, fontFamily: FONT_BODY }}
          >
            {tr(`plugins.starter.${p.id}`)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title={tr("plugins.code")}>
          <textarea
            value={code} onChange={(e) => setCode(e.target.value)} rows={16} spellCheck={false}
            className="w-full px-3 py-2.5 rounded-xl text-[12.5px] outline-none resize-none mb-3"
            style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
          />
          <div className="flex items-center gap-2">
            <input
              value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("plugins.namePlaceholder")}
              className="flex-1 px-3 py-2 rounded-lg text-[13px] outline-none"
              style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
            />
            <Btn variant="subtle" icon={Save} onClick={() => name.trim() && onSavePlugin(name.trim(), code)} disabled={!name.trim()}>{tr("common.save")}</Btn>
            <Btn variant="primary" icon={Play} onClick={run}>{tr("plugins.run")}</Btn>
          </div>
        </Panel>

        <Panel title={tr("plugins.output")}>
          {!output ? (
            <EmptyState icon={Terminal} title={tr("plugins.noRunTitle")} body={tr("plugins.noRunBody")} />
          ) : !output.ok ? (
            <div className="rounded-xl p-3.5 text-[12.5px]" style={{ background: `${t.danger}14`, color: t.danger, fontFamily: FONT_MONO }}>{tr("plugins.error", { msg: output.error })}</div>
          ) : isHexArray(output.result) ? (
            <div>
              <div className="flex rounded-xl overflow-hidden mb-3" style={{ border: `1px solid ${t.border}` }}>
                {output.result.map((h, i) => <div key={i} className="flex-1 h-16" style={{ background: h }} title={h} />)}
              </div>
              <Btn variant="primary" icon={Check} onClick={() => onApplyResult(output.result)}>{tr("plugins.applyToActive")}</Btn>
            </div>
          ) : typeof output.result === "string" && isValidHex(output.result) ? (
            <div>
              <div className="w-full h-16 rounded-xl mb-2" style={{ background: normalizeHex(output.result), border: `1px solid ${t.border}` }} />
              <div className="text-[13px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{output.result}</div>
            </div>
          ) : (
            <pre className="text-[12px] whitespace-pre-wrap break-all rounded-xl p-3.5" style={{ color: t.textPrimary, fontFamily: FONT_MONO, background: t.surface2 }}>{safeStringify(output.result)}</pre>
          )}
        </Panel>
      </div>

      <Panel title={tr("plugins.saved")} eyebrow={tr("plugins.savedEyebrow")}>
        {savedPlugins.length === 0 ? (
          <p className="text-[12.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("plugins.noneSaved")}</p>
        ) : (
          <div className="space-y-2">
            {savedPlugins.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                <Terminal size={14} style={{ color: t.textTertiary }} />
                <span className="flex-1 text-[13px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{p.name}</span>
                {p.pinned && <Pill tone="accent">{tr("plugins.pinned")}</Pill>}
                <IconBtn icon={Pin} title={p.pinned ? tr("plugins.unpin") : tr("plugins.pin")} active={p.pinned} size={28} onClick={() => onTogglePin(p.id)} />
                <IconBtn icon={FolderOpen} title={tr("plugins.loadIntoEditor")} size={28} onClick={() => load(p)} />
                <IconBtn icon={Trash2} title={tr("common.delete")} size={28} danger onClick={() => onDeletePlugin(p.id)} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ============================== pinned plugin view (plugin registered as its own tab) ============================== */
function PinnedPluginView({ plugin, colors, onApplyResult }) {
  const { tr } = useI18n();
  const t = useT();
  const [output, setOutput] = useState(null);

  useEffect(() => {
    setOutput(runPlugin(plugin.code, colors));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plugin.id, plugin.code, colors.map((c) => c.hex).join(",")]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <div className="flex items-center gap-2">
        <Pin size={13} style={{ color: t.accent }} />
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("plugins.pinnedPlugin")}</span>
      </div>
      <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{plugin.name}</h1>
      <Panel title={tr("plugins.output")} action={<Pill>{tr("plugins.autoRuns")}</Pill>}>
        {!output ? (
          <p className="text-[12.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("plugins.running")}</p>
        ) : !output.ok ? (
          <div className="rounded-xl p-3.5 text-[12.5px]" style={{ background: `${t.danger}14`, color: t.danger, fontFamily: FONT_MONO }}>{tr("plugins.error", { msg: output.error })}</div>
        ) : isHexArray(output.result) ? (
          <div>
            <div className="flex rounded-xl overflow-hidden mb-3" style={{ border: `1px solid ${t.border}` }}>
              {output.result.map((h, i) => <div key={i} className="flex-1 h-16" style={{ background: h }} title={h} />)}
            </div>
            <Btn variant="primary" icon={Check} onClick={() => onApplyResult(output.result)}>{tr("plugins.applyToActive")}</Btn>
          </div>
        ) : typeof output.result === "string" && isValidHex(output.result) ? (
          <div>
            <div className="w-full h-16 rounded-xl mb-2" style={{ background: normalizeHex(output.result), border: `1px solid ${t.border}` }} />
            <div className="text-[13px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{output.result}</div>
          </div>
        ) : (
          <pre className="text-[12px] whitespace-pre-wrap break-all rounded-xl p-3.5" style={{ color: t.textPrimary, fontFamily: FONT_MONO, background: t.surface2 }}>{safeStringify(output.result)}</pre>
        )}
      </Panel>
      <p className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {tr("plugins.editNote")}
      </p>
    </div>
  );
}

/* ============================== tab: workflows (macro engine) ============================== */
const STEP_TYPES = [
  { id: "generate", label: "Generate new palette", icon: Wand2, defaults: { harmonyType: "analogous", baseHex: "#3D32B8", count: 5 } },
  { id: "regenerate", label: "Regenerate unlocked colors", icon: RefreshCw, defaults: { harmonyType: "analogous" } },
  { id: "shuffle", label: "Shuffle unlocked colors", icon: Shuffle, defaults: {} },
  { id: "save_palette", label: "Save palette to library", icon: Save, defaults: { name: "Workflow palette" } },
  { id: "set_theme_mode", label: "Set theme mode", icon: Sun, defaults: { mode: "dark" } },
  { id: "copy_css", label: "Copy palette as CSS", icon: Copy, defaults: {} },
  { id: "copy_json", label: "Copy palette as JSON", icon: Copy, defaults: {} },
  { id: "navigate", label: "Open a tab", icon: ArrowRight, defaults: { tab: "palette" } },
];


function StepEditor({ step, onChange }) {
  const t = useT();
  const { tr } = useI18n();
  const set = (patch) => onChange({ ...step, params: { ...step.params, ...patch } });
  const smallInput = { background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO };

  if (step.type === "generate") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Select value={step.params.harmonyType} onChange={(v) => set({ harmonyType: v })} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} />
        <AdvancedColorPicker value={step.params.baseHex} onChange={(hex) => set({ baseHex: hex })} size={32} rounded="rounded-lg" title={tr("workflow.baseColor")} />
        <input value={step.params.baseHex} onChange={(e) => set({ baseHex: e.target.value })} className="w-24 px-2 py-1.5 rounded-lg text-[12px] outline-none" style={smallInput} />
        <input type="range" min={3} max={8} value={step.params.count} onChange={(e) => set({ count: Number(e.target.value) })} className="w-20" />
        <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("workflow.nColors", { n: step.params.count })}</span>
      </div>
    );
  }
  if (step.type === "regenerate") {
    return <Select value={step.params.harmonyType} onChange={(v) => set({ harmonyType: v })} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} />;
  }
  if (step.type === "save_palette") {
    return <input value={step.params.name} onChange={(e) => set({ name: e.target.value })} placeholder={tr("workflow.paletteName")} className="w-full px-2.5 py-1.5 rounded-lg text-[12.5px] outline-none" style={{ ...smallInput, fontFamily: FONT_BODY }} />;
  }
  if (step.type === "set_theme_mode") {
    return <SegButton options={[{ id: "dark", label: tr("settings.themeDark") }, { id: "light", label: tr("settings.themeLight") }]} value={step.params.mode} onChange={(v) => set({ mode: v })} />;
  }
  if (step.type === "navigate") {
    return <Select value={step.params.tab} onChange={(v) => set({ tab: v })} options={NAV_ITEMS.map((n) => ({ id: n.id, label: tr(n.label) }))} />;
  }
  return <span className="text-[12px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("workflow.noSettings")}</span>;
}

function WorkflowsTab({ macros, onSaveMacro, onDeleteMacro, onRunMacro, runningId }) {
  const { tr } = useI18n();
  const t = useT();
  const [draftSteps, setDraftSteps] = useState([]);
  const [addType, setAddType] = useState(STEP_TYPES[0].id);
  const [macroName, setMacroName] = useState("");

  const addStep = () => {
    const def = STEP_TYPES.find((s) => s.id === addType);
    setDraftSteps((prev) => [...prev, { id: uid(), type: def.id, params: { ...def.defaults } }]);
  };
  const updateStep = (id, next) => setDraftSteps((prev) => prev.map((s) => (s.id === id ? next : s)));
  const removeStep = (id) => setDraftSteps((prev) => prev.filter((s) => s.id !== id));
  const moveStep = (id, dir) => setDraftSteps((prev) => {
    const idx = prev.findIndex((s) => s.id === id);
    const next = idx + dir;
    if (next < 0 || next >= prev.length) return prev;
    const copy = [...prev];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    return copy;
  });
  const saveMacro = () => {
    if (!macroName.trim() || draftSteps.length === 0) return;
    onSaveMacro(macroName.trim(), draftSteps);
    setMacroName(""); setDraftSteps([]);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("workflow.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("workflow.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("workflow.intro")}
        </p>
      </div>

      <Panel title={tr("workflow.build")}>
        {draftSteps.length === 0 ? (
          <p className="text-[12.5px] mb-4" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("workflow.noSteps")}</p>
        ) : (
          <div className="space-y-2 mb-4">
            {draftSteps.map((step, i) => {
              const def = STEP_TYPES.find((s) => s.id === step.type);
              return (
                <div key={step.id} className="rounded-xl p-3" style={{ background: t.surface2 }}>
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className="text-[10.5px] w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO }}>{i + 1}</span>
                    <def.icon size={13} style={{ color: t.accent }} />
                    <span className="text-[12.5px] font-medium flex-1" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tr(`workflow.step.${def.id}`)}</span>
                    <IconBtn icon={ChevronUp} size={24} title={tr("workflow.moveUp")} onClick={() => moveStep(step.id, -1)} />
                    <IconBtn icon={ChevronDown} size={24} title={tr("workflow.moveDown")} onClick={() => moveStep(step.id, 1)} />
                    <IconBtn icon={X} size={24} title={tr("common.remove")} onClick={() => removeStep(step.id)} />
                  </div>
                  <StepEditor step={step} onChange={(next) => updateStep(step.id, next)} />
                </div>
              );
            })}
          </div>
        )}
        <div className="flex items-center gap-2 mb-4">
          <Select value={addType} onChange={setAddType} options={STEP_TYPES.map((s) => ({ id: s.id, label: tr(`workflow.step.${s.id}`) }))} style={{ flex: 1 }} />
          <Btn variant="subtle" icon={Plus} onClick={addStep}>{tr("workflow.addStep")}</Btn>
        </div>
        <div className="flex items-center gap-2">
          <input value={macroName} onChange={(e) => setMacroName(e.target.value)} placeholder={tr("workflow.namePlaceholder")} className="flex-1 px-3 py-2 rounded-lg text-[13px] outline-none" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }} />
          <Btn variant="primary" icon={Save} onClick={saveMacro} disabled={!macroName.trim() || draftSteps.length === 0}>{tr("workflow.saveMacro")}</Btn>
        </div>
      </Panel>

      <Panel title={tr("workflow.saved")}>
        {macros.length === 0 ? (
          <EmptyState icon={Workflow} title={tr("workflow.noMacros")} body={tr("workflow.noMacrosBody")} />
        ) : (
          <div className="space-y-2">
            {macros.map((m) => (
              <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: t.surface2 }}>
                <Workflow size={15} style={{ color: t.textTertiary }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{m.name}</div>
                  <div className="text-[11px] truncate" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                    {m.steps.length === 1 ? tr("workflow.oneStep") : tr("workflow.nSteps", { n: m.steps.length })} · {m.steps.map((s) => tr(STEP_TYPES.find((x) => x.id === s.type) ? `workflow.step.${s.type}` : s.type).split(" ")[0]).join(" -> ")}
                  </div>
                </div>
                <Btn size="sm" variant="primary" icon={runningId === m.id ? Loader2 : Play} onClick={() => onRunMacro(m)} disabled={runningId === m.id}>{runningId === m.id ? tr("workflow.running") : tr("workflow.run")}</Btn>
                <IconBtn icon={Trash2} title={tr("common.delete")} danger onClick={() => onDeleteMacro(m.id)} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

/* ============================== tab: print production ============================== */
/* ============================== tab: print production ============================== */

/**
 * Media and press profiles.
 *
 * These are simplified models, not ICC profiles. Each one captures the handful
 * of effects that decide whether a color survives a given process: how much
 * ink the paper drinks, how much the dot spreads, and what the total ink
 * ceiling is before drying and cracking become real problems. Real numbers
 * vary by press and by stock, so every one of them says so.
 */
const PRINT_SUBSTRATES = [
  { id: "coated-gloss", label: "Coated gloss", absorb: 0.06, dotGain: 0.10, inkLimit: 320, note: "Ink stays on the surface. Colors read brightest and most saturated here." },
  { id: "coated-matte", label: "Coated matte", absorb: 0.10, dotGain: 0.12, inkLimit: 310, note: "Almost the saturation of gloss with noticeably less glare. A common default for books." },
  { id: "uncoated", label: "Uncoated", absorb: 0.22, dotGain: 0.18, inkLimit: 280, note: "Ink soaks in, so everything softens and darkens slightly. Expect muted results." },
  { id: "recycled", label: "Recycled / kraft", absorb: 0.30, dotGain: 0.20, inkLimit: 260, note: "The stock's own color shows through, which cools or warms everything printed on it." },
  { id: "newsprint", label: "Newsprint", absorb: 0.42, dotGain: 0.28, inkLimit: 240, note: "Very porous and fast to yellow. Detail and saturation both suffer badly." },
  { id: "vinyl", label: "Vinyl / signage", absorb: 0.05, dotGain: 0.08, inkLimit: 330, note: "Non-porous, so ink sits on top and stays vivid. Needs a curing step to stay that way." },
  { id: "textile", label: "Textile / screen print", absorb: 0.35, dotGain: 0.24, inkLimit: 300, note: "Fabric pulls ink into the weave. Fine detail fills in and colors read darker." },
  { id: "laser", label: "Mono laser", absorb: 0.18, dotGain: 0.16, inkLimit: 240, note: "Single-color toner on plain paper. Greys are built entirely from dot density." },
];

const PRINT_OUTPUT_MODES = [
  { id: "process", label: "Process color", hint: "Four-color CMYK, the standard commercial print setup." },
  { id: "mono", label: "Black and white", hint: "One ink, every grey from that ink's dot density. Most of the world's print runs this way." },
  { id: "duotone", label: "Duotone", hint: "Two inks, usually a dark and a light, blended to build a richer range than a single ink can." },
  { id: "spot", label: "Spot accent", hint: "One premixed brand ink plus single-channel black for everything else." },
];

/** Simulates what the ink does on a given stock, without pretending to be an ICC profile. */
function simulateOnSubstrate(hex, substrate, outputMode) {
  if (outputMode === "mono") return toGrayscale(hex, 1 + substrate.dotGain);
  const softened = mixInSpace(hex, toGrayscale(hex), substrate.absorb, "oklab");
  if (outputMode === "duotone") return mixInSpace(softened, toGrayscale(softened), 0.35, "oklab");
  // Dot gain darkens midtones slightly without touching the extremes much.
  const { h, s, l } = hexToHsl(softened);
  const gain = substrate.dotGain * 100 * (l > 8 && l < 92 ? Math.sin((l / 100) * Math.PI) : 0);
  return hslToHex({ h, s: clamp(s + substrate.absorb * 8, 0, 100), l: clamp(l - gain * 0.35, 0, 100) });
}

/** Findings that only make sense when two or more colors are on the sheet together. */
function printCollisions(colors, mode) {
  const out = [];
  const greys = colors.map((c) => ({ hex: c.hex, grey: toGrayscale(c.hex), ink: grayscaleInk(c.hex) }));
  for (let i = 0; i < greys.length; i++) {
    for (let j = i + 1; j < greys.length; j++) {
      const a = greys[i];
      const b = greys[j];
      const delta = Math.abs(a.ink - b.ink);
      if (delta < 4) {
        out.push({
          a: a.hex, b: b.hex, delta,
          note: `These two convert to within ${delta.toFixed(1)} percent of the same grey, so a single-ink job will not separate them.`,
        });
      }
    }
  }
  return out;
}

function PrintProductionTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [outputMode, setOutputMode] = useState("process");
  const [substrateId, setSubstrateId] = useState("coated-matte");
  const [inkLimit, setInkLimit] = useState(null);
  const [showHalftone, setShowHalftone] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const substrate = PRINT_SUBSTRATES.find((s) => s.id === substrateId) || PRINT_SUBSTRATES[1];
  const limit = inkLimit ?? substrate.inkLimit;
  const riskTone = { low: "success", moderate: "warning", high: "danger" };

  const rows = useMemo(() => colors.map((c) => {
    const rgb = hexToRgb(c.hex);
    const cmyk = rgbToCmyk(rgb);
    const coverage = inkCoverage(cmyk);
    const grey = toGrayscale(c.hex);
    const greyInk = grayscaleInk(c.hex);
    return {
      id: c.id,
      hex: c.hex,
      cmyk,
      coverage,
      overLimit: coverage > limit,
      richBlack: richBlackAdvice(c.hex, tr),
      risk: gamutRisk(c.hex),
      safeVariant: gamutRisk(c.hex) !== "low" ? printSafeVariant(c.hex) : null,
      grey,
      greyInk,
      simulated: simulateOnSubstrate(c.hex, substrate, outputMode),
    };
  }), [colors.map((c) => c.hex).join(","), substrateId, outputMode, limit]);

  const collisions = useMemo(() => printCollisions(colors, outputMode), [colors.map((c) => c.hex).join(","), outputMode]);

  const monoRamp = useMemo(() => {
    const sorted = [...colors].map((c) => grayscaleInk(c.hex)).sort((a, b) => a - b);
    return sorted;
  }, [colors.map((c) => c.hex).join(",")]);

  const tooManyInk = rows.filter((r) => r.overLimit).length;
  const highRisk = rows.filter((r) => r.risk === "high").length;

  const buildSpecSheet = () => {
    const lines = [];
    lines.push(`# ${tr("print.specSheetTitle")}`);
    lines.push("");
    lines.push(tr("print.specOutputMode", { v: tr(`print.mode.${outputMode}.label`) }));
    lines.push(tr("print.specSubstrate", { v: tr(`print.substrate.${substrate.id}.label`) }));
    lines.push(tr("print.specInkLimit", { v: limit }));
    lines.push(tr("print.specGenerated", { v: new Date().toISOString() }));
    lines.push("");
    lines.push(`## ${tr("print.specColors")}`);
    lines.push("");
    lines.push(tr("print.specTableHeader"));
    lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
    rows.forEach((r) => {
      lines.push(
        `| ${r.hex} | ${r.cmyk.c.toFixed(0)} | ${r.cmyk.m.toFixed(0)} | ${r.cmyk.y.toFixed(0)} | ${r.cmyk.k.toFixed(0)} | ${r.coverage.toFixed(0)}% | ${r.grey} | ${r.greyInk.toFixed(0)}% | ${r.risk} |`
      );
    });
    lines.push("");
    if (collisions.length > 0) {
      lines.push(`## ${tr("print.specCollisions")}`);
      lines.push("");
      collisions.forEach((c) => lines.push(`- ${tr("print.specCollisionLine", { a: c.a, b: c.b, v: c.delta.toFixed(1) })}`));
      lines.push("");
    }
    lines.push(`## ${tr("print.specNotes")}`);
    lines.push("");
    lines.push(`- ${tr(`print.substrate.${substrate.id}.note`)}`);
    if (tooManyInk > 0) lines.push(`- ${tr("print.specInkOver", { n: tooManyInk, limit })}`);
    if (highRisk > 0) lines.push(`- ${tr("print.specGamutOver", { n: highRisk })}`);
    lines.push(`- ${tr("print.specProofNote")}`);
    return lines.join("\n");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("print.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("print.title")}</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("print.intro")}
          </p>
        </div>
        <Btn variant="subtle" icon={FileDown} onClick={() => { downloadTextFile("verynie-print-spec.md", buildSpecSheet(), "text/markdown"); pushToast(tr("print.specSaved"), "check"); }}>
          {tr("print.specSheet")}
        </Btn>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-4 min-w-0">
          {rows.map((r) => {
            const isOpen = expanded === r.id;
            return (
              <Panel key={r.id} noPad>
                <div className="flex items-center gap-4 p-4 flex-wrap">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-14 h-14 rounded-xl" style={{ background: r.hex, border: `1px solid ${t.borderSoft}` }} title={tr("print.asDesigned")} />
                    <div className="w-14 h-14 rounded-xl relative overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }} title={tr("print.simulatedOn", { name: tr(`print.substrate.${substrate.id}.label`) })}>
                      <div className="absolute inset-0" style={{ background: r.simulated }} />
                      {showHalftone && (
                        <div
                          className="absolute inset-0"
                          style={{
                            backgroundImage: `radial-gradient(circle, rgba(0,0,0,${0.18 + substrate.dotGain}) 28%, transparent 30%)`,
                            backgroundSize: `${Math.max(3, Math.round(9 - substrate.dotGain * 22))}px ${Math.max(3, Math.round(9 - substrate.dotGain * 22))}px`,
                          }}
                        />
                      )}
                    </div>
                    <div className="w-14 h-14 rounded-xl" style={{ background: r.grey, border: `1px solid ${t.borderSoft}` }} title={tr("print.toGrey")} />
                  </div>

                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{r.hex}</span>
                      {outputMode === "process" && <Pill tone={riskTone[r.risk]}>{r.risk === "low" ? tr("print.printSafe") : r.risk === "moderate" ? tr("print.moderateRisk") : tr("print.highRisk")}</Pill>}
                      {r.overLimit && <Pill tone="danger" icon={AlertTriangle}>{tr("print.inkPct", { v: r.coverage.toFixed(0) })}</Pill>}
                      <Pill tone="default">{tr("print.greyPct", { v: r.greyInk.toFixed(0) })}</Pill>
                    </div>
                    <div className="text-[11.5px] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                      C{r.cmyk.c.toFixed(0)} M{r.cmyk.m.toFixed(0)} Y{r.cmyk.y.toFixed(0)} K{r.cmyk.k.toFixed(0)} · {tr("print.totalCoverage", { v: `${r.coverage.toFixed(0)}%` })}
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: t.surface2, maxWidth: 260 }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${clamp((r.coverage / Math.max(limit + 80, 1)) * 100, 0, 100)}%`, background: r.overLimit ? t.danger : t.success }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {r.safeVariant && (
                      <div className="text-center">
                        <div className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("print.saferAlt")}</div>
                        <div className="w-9 h-9 rounded-lg mx-auto" style={{ background: r.safeVariant, border: `1px solid ${t.borderSoft}` }} title={r.safeVariant} />
                      </div>
                    )}
                    <IconBtn icon={isOpen ? ChevronUp : ChevronDown} title={tr("print.details")} size={28} onClick={() => setExpanded(isOpen ? null : r.id)} />
                  </div>
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2.5" style={{ borderTop: `1px solid ${t.borderSoft}`, paddingTop: 12 }}>
                    <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                      {tr("print.onSubstrate", { name: tr(`print.substrate.${substrate.id}.label`), hex: r.simulated })} {tr(`print.substrate.${substrate.id}.note`)} {tr("print.dotGain", { v: Math.round(substrate.dotGain * 100) })}
                    </p>
                    {outputMode !== "mono" && r.risk !== "low" && (
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                        {tr("print.gamutNote")}
                      </p>
                    )}
                    {outputMode !== "mono" && r.overLimit && (
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                        {tr("print.overInkNote", { v: limit })}
                      </p>
                    )}
                    {r.richBlack && <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("print.richBlackAdvice")}</p>}
                    <p className="text-[11.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                      {tr("print.monoDot", { v: r.greyInk.toFixed(0), hex: r.grey })}
                    </p>
                  </div>
                )}
              </Panel>
            );
          })}

          <Panel
            title={tr("print.monoRamp")}
            eyebrow={tr("print.monoRampEyebrow")}
          >
            <div className="flex rounded-lg overflow-hidden mb-3" style={{ border: `1px solid ${t.borderSoft}` }}>
              {[...colors]
                .map((c) => ({ hex: c.hex, ink: grayscaleInk(c.hex) }))
                .sort((a, b) => a.ink - b.ink)
                .map((c, i) => (
                  <div key={i} className="flex-1 h-16 relative" style={{ background: toGrayscale(c.hex) }} title={tr("print.becomesInk", { hex: c.hex, v: c.ink.toFixed(0) })}>
                    {showHalftone && (
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: `radial-gradient(circle, rgba(0,0,0,0.3) 30%, transparent 32%)`,
                          backgroundSize: `${Math.max(3, Math.round(10 - (c.ink / 100) * 7))}px ${Math.max(3, Math.round(10 - (c.ink / 100) * 7))}px`,
                        }}
                      />
                    )}
                  </div>
                ))}
            </div>
            <div className="text-[10.5px] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
              {monoRamp.map((v) => `${v.toFixed(0)}%`).join("   ")}
            </div>
            {collisions.length === 0 ? (
              <Pill tone="success" icon={Check}>{tr("print.noCollisions")}</Pill>
            ) : (
              <div className="space-y-2">
                {collisions.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: c.a }} />
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: toGrayscale(c.a) }} />
                    <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("print.and")}</span>
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: c.b }} />
                    <div className="w-7 h-7 rounded-md shrink-0" style={{ background: toGrayscale(c.b) }} />
                    <span className="text-[11.5px] flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("print.monoCollision", { v: c.delta.toFixed(1) })}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title={tr("print.outputPanel")}>
            <div className="space-y-1.5 mb-4">
              {PRINT_OUTPUT_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setOutputMode(m.id)}
                  className="w-full text-left px-2.5 py-2 rounded-lg"
                  style={{ background: outputMode === m.id ? t.surface2 : "transparent", border: `1px solid ${outputMode === m.id ? t.border : "transparent"}` }}
                >
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tr(`print.mode.${m.id}.label`)}</div>
                  <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`print.mode.${m.id}.hint`)}</div>
                </button>
              ))}
            </div>

            <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("print.substrateLabel")}</div>
            <Select value={substrateId} onChange={(v) => { setSubstrateId(v); setInkLimit(null); }} options={PRINT_SUBSTRATES.map((s) => ({ id: s.id, label: tr(`print.substrate.${s.id}.label`) }))} style={{ width: "100%" }} />
            <p className="text-[11px] leading-relaxed mt-2" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`print.substrate.${substrate.id}.note`)}</p>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("print.inkCeiling")}</span>
                <span className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{limit}%</span>
              </div>
              <input type="range" min={200} max={360} value={limit} onChange={(e) => setInkLimit(Number(e.target.value))} className="w-full" />
              <button onClick={() => setInkLimit(null)} className="text-[10.5px] mt-1.5" style={{ color: t.accent, fontFamily: FONT_BODY, background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                {tr("print.useSubstrateRecommendation", { name: tr(`print.substrate.${substrate.id}.label`) })}
              </button>
            </div>

            <label className="flex items-center gap-2 mt-4 cursor-pointer">
              <input type="checkbox" checked={showHalftone} onChange={(e) => setShowHalftone(e.target.checked)} />
              <span className="text-[12px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("print.showHalftone")}</span>
            </label>
          </Panel>

          <Panel title={tr("print.whereTitle")} eyebrow={tr("print.whereEyebrow")}>
            <div className="space-y-2.5">
              {[
                { label: tr("print.whereDocuments"), body: tr("print.whereDocumentsBody") },
                { label: tr("print.wherePackaging"), body: tr("print.wherePackagingBody") },
                { label: tr("print.whereSignage"), body: tr("print.whereSignageBody") },
                { label: tr("print.whereTextile"), body: tr("print.whereTextileBody") },
                { label: tr("print.whereEngraving"), body: tr("print.whereEngravingBody") },
                { label: tr("print.whereFax"), body: tr("print.whereFaxBody") },
              ].map((row, i) => (
                <div key={i}>
                  <div className="text-[12px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{row.label}</div>
                  <div className="text-[11px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{row.body}</div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={tr("print.preflight")} eyebrow={tr("print.preflightEyebrow")}>
            <div className="space-y-2">
              {[
                { label: tr("print.pfInkLabel"), ok: tooManyInk === 0, detail: tooManyInk === 0 ? tr("print.pfInkOk") : tr("print.pfInkOver", { n: tooManyInk, limit }) },
                { label: tr("print.pfGamutLabel"), ok: highRisk === 0, detail: highRisk === 0 ? tr("print.pfGamutOk") : tr("print.pfGamutOver", { n: highRisk }) },
                { label: tr("print.pfMonoLabel"), ok: collisions.length === 0, detail: collisions.length === 0 ? tr("print.pfMonoOk") : tr("print.pfMonoOver", { n: collisions.length }) },
                { label: tr("print.pfTextLabel"), ok: true, detail: tr("print.pfTextDetail") },
                { label: tr("print.pfProofLabel"), ok: false, detail: tr("print.pfProofDetail") },
              ].map((row, i) => (
                <div key={i} className="flex items-start gap-2.5 py-1.5" style={{ borderTop: i > 0 ? `1px solid ${t.borderSoft}` : "none" }}>
                  <span className="mt-[3px] shrink-0">
                    {row.ok ? <Check size={13} style={{ color: t.success }} /> : <CircleDot size={13} style={{ color: t.warning }} />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{row.label}</div>
                    <div className="text-[10.5px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{row.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
/* ============================== tab: data visualization palettes ============================== */
const DATAVIZ_BAR_HEIGHTS = [62, 38, 78, 28, 54, 70, 44, 88, 33, 58, 46, 72];
const DATAVIZ_DIVERGING_VALUES = [42, -28, 16, -62, 71, -12, 55, -38];

function DataVizTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [mode, setMode] = useState("categorical");
  const [count, setCount] = useState(6);
  const seedDefault = colors[0] ? rgbToHsl(hexToRgb(colors[0].hex)).h : 250;
  const [seedHue, setSeedHue] = useState(Math.round(seedDefault));
  const [hueA, setHueA] = useState(8);
  const [hueB, setHueB] = useState(215);

  const palette = useMemo(() => {
    if (mode === "categorical") return generateCategoricalPalette(count, seedHue);
    if (mode === "sequential") return generateSequentialPalette(rgbToHex(hslToRgb({ h: seedHue, s: 70, l: 50 })), count);
    return generateDivergingPalette(hueA, hueB, count);
  }, [mode, count, seedHue, hueA, hueB]);

  const cbFloor = useMemo(() => dataVizColorblindFloor(palette), [palette]);
  const cbTone = cbFloor >= 15 ? t.success : cbFloor >= 8 ? t.warning : t.danger;
  const cbLabel = cbFloor >= 15 ? tr("dataviz.cbSafe") : cbFloor >= 8 ? tr("dataviz.cbBorderline") : tr("dataviz.cbRisky");

  const exportPalette = () => { copyToClipboard(paletteToJson(palette)); pushToast(tr("dataviz.copiedAsJson"), "check"); };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
      <div className="space-y-4 min-w-0">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("dataviz.engine")}</div>
            <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.dataviz")}</h1>
          </div>
          <SegButton options={[{ id: "categorical", label: tr("dataviz.modeCategorical") }, { id: "sequential", label: tr("dataviz.modeSequential") }, { id: "diverging", label: tr("dataviz.modeDiverging") }]} value={mode} onChange={setMode} size="md" />
        </div>

        <Panel title={tr("dataviz.livePreview")} noPad>
          <div className="p-6">
            {mode === "categorical" && (
              <div className="flex items-end gap-2" style={{ height: 160 }}>
                {palette.map((c, i) => (
                  <div key={i} className="flex-1 rounded-t-md transition-all" style={{ height: `${DATAVIZ_BAR_HEIGHTS[i % DATAVIZ_BAR_HEIGHTS.length]}%`, background: c }} title={c} />
                ))}
              </div>
            )}
            {mode === "sequential" && (
              <div className="grid grid-cols-8 gap-1.5" style={{ height: 160 }}>
                {Array.from({ length: 32 }).map((_, i) => {
                  const v = Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.33));
                  const idx = clamp(Math.round(v * (palette.length - 1)), 0, palette.length - 1);
                  return <div key={i} className="rounded" style={{ background: palette[idx] }} />;
                })}
              </div>
            )}
            {mode === "diverging" && (
              <div className="space-y-2 flex flex-col justify-center" style={{ height: 160 }}>
                {DATAVIZ_DIVERGING_VALUES.map((v, i) => {
                  const t01 = (v + 100) / 200;
                  const idx = clamp(Math.round(t01 * (palette.length - 1)), 0, palette.length - 1);
                  return (
                    <div key={i} className="flex items-center h-5">
                      <div className="w-1/2 flex justify-end">{v < 0 && <div style={{ width: `${Math.abs(v)}%`, maxWidth: "100%", height: "100%", background: palette[idx], borderRadius: "4px 0 0 4px" }} />}</div>
                      <div className="w-px self-stretch shrink-0" style={{ background: t.borderSoft }} />
                      <div className="w-1/2">{v >= 0 && <div style={{ width: `${Math.abs(v)}%`, maxWidth: "100%", height: "100%", background: palette[idx], borderRadius: "0 4px 4px 0" }} />}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 px-6 pb-5 flex-wrap">
            {palette.map((c, i) => (
              <div key={i} className="w-8 h-8 rounded-lg" style={{ background: c, border: `1px solid ${t.borderSoft}` }} title={c} />
            ))}
          </div>
        </Panel>

        <Panel eyebrow={tr("dataviz.cbEyebrow")} title={tr("dataviz.cbTitle")} action={<Pill tone={cbFloor >= 15 ? "success" : cbFloor >= 8 ? "warning" : "danger"}>{cbLabel}</Pill>}>
          <p className="text-[12px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
            {tr("dataviz.cbBody1")} <span style={{ color: cbTone, fontFamily: FONT_MONO, fontWeight: 600 }}>ΔE {cbFloor.toFixed(1)}</span>.
            {tr("dataviz.cbBody2")}
          </p>
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel eyebrow={tr("dataviz.generate")} title={mode === "categorical" ? tr("dataviz.titleCategories") : mode === "sequential" ? tr("dataviz.titleSteps") : tr("dataviz.titleDivergingSteps")}>
          <label className="text-[11.5px] mb-1.5 block" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("dataviz.count", { n: count })}</label>
          <input type="range" min={3} max={mode === "categorical" ? 12 : 11} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full mb-4" />

          {mode !== "diverging" ? (
            <>
              <label className="text-[11.5px] mb-1.5 block" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("dataviz.seedHue", { v: seedHue })}</label>
              <input type="range" min={0} max={360} value={seedHue} onChange={(e) => setSeedHue(Number(e.target.value))} className="w-full" />
            </>
          ) : (
            <>
              <label className="text-[11.5px] mb-1.5 block" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("dataviz.negativeHue", { v: hueA })}</label>
              <input type="range" min={0} max={360} value={hueA} onChange={(e) => setHueA(Number(e.target.value))} className="w-full mb-4" />
              <label className="text-[11.5px] mb-1.5 block" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("dataviz.positiveHue", { v: hueB })}</label>
              <input type="range" min={0} max={360} value={hueB} onChange={(e) => setHueB(Number(e.target.value))} className="w-full" />
            </>
          )}

          <Btn variant="subtle" icon={Copy} full onClick={exportPalette} style={{ marginTop: 16 }}>{tr("dataviz.copyPaletteJson")}</Btn>
        </Panel>

        <Panel eyebrow={tr("dataviz.method")} title={mode === "categorical" ? tr("dataviz.methodGreedy") : mode === "sequential" ? tr("dataviz.methodLab") : tr("dataviz.methodSymmetric")}>
          <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {mode === "categorical" && tr("dataviz.methodCategoricalBody")}
            {mode === "sequential" && tr("dataviz.methodSequentialBody")}
            {mode === "diverging" && tr("dataviz.methodDivergingBody")}
          </p>
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: color psychology ============================== */
function ColorPsychologyTab({ colors }) {
  const { tr } = useI18n();
  const t = useT();
  const families = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const c of colors) {
      const { h, s, l } = rgbToHsl(hexToRgb(c.hex));
      const fam = psychHueFamily(h, s, l, tr);
      if (seen.has(fam)) continue;
      seen.add(fam);
      out.push({ color: c, family: fam, meaningKey: psychHueFamily(h, s, l) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors.map((c) => c.hex).join(","), tr]);

  const CONTEXTS = [
    { label: tr("psych.regionWestern"), key: "western" },
    { label: tr("psych.regionEastAsian"), key: "eastAsian" },
    { label: tr("psych.regionSouthAsian"), key: "southAsian" },
    { label: tr("psych.regionMiddleEastern"), key: "middleEastern" },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("psych.engine")}</div>
        <h1 className="text-[22px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("psych.title")}</h1>
        <p className="text-[12.5px] max-w-xl leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("psych.intro")}
        </p>
      </div>

      <div className="space-y-4">
        {families.map(({ color, family, meaningKey }) => {
          const meanings = CULTURAL_COLOR_MEANINGS[meaningKey];
          return (
            <Panel key={color.id} noPad>
              <div className="flex items-center gap-3 px-5 pt-4 pb-3" style={{ borderBottom: `1px solid ${t.borderSoft}` }}>
                <div className="w-9 h-9 rounded-lg shrink-0" style={{ background: color.hex, border: `1px solid ${t.borderSoft}` }} />
                <div>
                  <div className="text-[13.5px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{family}</div>
                  <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{color.hex}</div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5">
                {CONTEXTS.map((ctx) => (
                  <div key={ctx.key}>
                    <div className="text-[10.5px] uppercase tracking-wide mb-1" style={{ color: t.accent, fontFamily: FONT_MONO }}>{ctx.label}</div>
                    <p className="text-[12px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tWord(tr, `psych.${meaningKey.toLowerCase()}.${ctx.key}`, meanings?.[ctx.key] ?? "")}</p>
                  </div>
                ))}
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

/* ============================== tab: health report (QA / diagnostics) ============================== */
function HealthReportTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const report = useMemo(() => paletteHealthScore(colors), [colors.map((c) => c.hex).join(",")]);
  const gradeColor = { A: t.success, B: t.success, C: t.warning, D: t.danger, F: t.danger }[report.grade];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("health.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("health.title")}</h1>
        </div>
        <Btn variant="subtle" icon={Download} onClick={() => { downloadTextFile("verynie-health-report.txt", healthReportText(colors, report, tr)); pushToast(tr("health.downloaded"), "check"); }}>{tr("health.exportReport")}</Btn>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4">
        <Panel>
          <div className="flex flex-col items-center py-3">
            <div className="w-28 h-28 rounded-full flex flex-col items-center justify-center mb-3" style={{ border: `6px solid ${gradeColor}`, background: `${gradeColor}14` }}>
              <span className="text-[34px] font-bold leading-none" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{report.grade}</span>
              <span className="text-[11.5px] mt-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{report.overall}/100</span>
            </div>
            {report.harmony && (
              <div className="text-center">
                <div className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("health.readsAs")}</div>
                <div className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(report.harmony.label)}</div>
                <div className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("health.confidence", { v: report.harmony.confidence.toFixed(0) })}</div>
              </div>
            )}
          </div>
        </Panel>

        <Panel title={tr("health.breakdown")}>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            <ScoreBar label={tr("health.accessibility")} value={report.accScore} />
            <ScoreBar label={tr("health.redundancy")} value={report.redundancyScore} />
            <ScoreBar label={tr("health.evenness")} value={report.evennessScore} />
            <ScoreBar label={tr("health.cbSafety")} value={report.cbScore} />
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Panel title={tr("health.nearDuplicates")} eyebrow={tr("health.flagged", { n: report.redundant.length })}>
          {report.redundant.length === 0 ? (
            <p className="text-[12px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("health.noDuplicates")}</p>
          ) : (
            <div className="space-y-2">
              {report.redundant.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-md" style={{ background: r.a.hex, border: `1px solid ${t.borderSoft}` }} />
                  <div className="w-7 h-7 rounded-md" style={{ background: r.b.hex, border: `1px solid ${t.borderSoft}` }} />
                  <span className="text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>ΔE2000 {r.deltaE.toFixed(1)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={tr("health.cbCollapse")} eyebrow={tr("health.flagged", { n: report.cbCollapse.length })}>
          {report.cbCollapse.length === 0 ? (
            <p className="text-[12px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("health.noCollapse")}</p>
          ) : (
            <div className="space-y-2">
              {report.cbCollapse.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-md" style={{ background: r.a.hex, border: `1px solid ${t.borderSoft}` }} />
                  <div className="w-7 h-7 rounded-md" style={{ background: r.b.hex, border: `1px solid ${t.borderSoft}` }} />
                  <span className="text-[11px] capitalize" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`cb.${r.type}`)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title={tr("health.scoring")}>
        <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("health.scoringBody")}
        </p>
      </Panel>
    </div>
  );
}

/* ============================== tab: history / time machine ============================== */
function HistoryTab({ history, historyIndex, onJump }) {
  const { tr } = useI18n();
  const t = useT();
  const [compareIdx, setCompareIdx] = useState(null);
  const current = history[historyIndex];
  const compareEntry = compareIdx !== null ? history[compareIdx] : null;
  const diff = compareEntry ? diffPalettes(compareEntry.colors, current.colors) : null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("history.engine")}</div>
        <h1 className="text-[22px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.history")}</h1>
        <p className="text-[12.5px] mb-5 max-w-xl leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("history.introStart")} {history.length === 1 ? tr("workflow.oneStep") : tr("workflow.nSteps", { n: history.length })} {tr("history.introEnd")}
        </p>

        <div className="space-y-1.5">
          {history.map((entry, i) => {
            const isCurrent = i === historyIndex;
            const isCompare = i === compareIdx;
            return (
              <div
                key={i}
                className="flex items-center gap-3 p-2.5 rounded-xl transition-colors"
                style={{ background: isCurrent ? `${t.accent}14` : t.surface, border: `1px solid ${isCurrent ? t.accent + "55" : isCompare ? t.primary + "77" : t.borderSoft}` }}
              >
                <span className="text-[10.5px] w-6 shrink-0 text-center" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{i + 1}</span>
                <div className="flex rounded-lg overflow-hidden shrink-0" style={{ width: 60, height: 24 }}>
                  {entry.colors.map((c, ci) => <div key={ci} className="flex-1" style={{ background: c.hex }} />)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{entry.label}</div>
                  <div className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{relativeTime(entry.at, tr)}</div>
                </div>
                {isCurrent ? (
                  <Pill tone="accent">{tr("history.current")}</Pill>
                ) : (
                  <Btn size="sm" variant="subtle" onClick={() => onJump(i)}>{tr("history.restore")}</Btn>
                )}
                <Btn size="sm" variant={isCompare ? "primary" : "ghost"} onClick={() => setCompareIdx(isCompare ? null : i)}>{isCompare ? tr("history.comparing") : tr("history.compare")}</Btn>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <Panel eyebrow={tr("history.comparison")} title={compareEntry ? tr("history.whatChanged") : tr("history.pickStep")}>
          {!compareEntry ? (
            <p className="text-[12px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("history.pickStepBody")}</p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="text-[10.5px] uppercase tracking-wide mb-1.5" style={{ color: t.success, fontFamily: FONT_MONO }}>{tr("history.addedSince", { n: diff.added.length })}</div>
                <div className="flex gap-1.5 flex-wrap min-h-[28px]">
                  {diff.added.length === 0 ? <span className="text-[11px]" style={{ color: t.textTertiary }}>{tr("history.none")}</span> :
                    diff.added.map((h) => <div key={h} className="w-7 h-7 rounded-md" style={{ background: h, border: `1px solid ${t.borderSoft}` }} title={h} />)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] uppercase tracking-wide mb-1.5" style={{ color: t.danger, fontFamily: FONT_MONO }}>{tr("history.removedSince", { n: diff.removed.length })}</div>
                <div className="flex gap-1.5 flex-wrap min-h-[28px]">
                  {diff.removed.length === 0 ? <span className="text-[11px]" style={{ color: t.textTertiary }}>{tr("history.none")}</span> :
                    diff.removed.map((h) => <div key={h} className="w-7 h-7 rounded-md" style={{ background: h, border: `1px solid ${t.borderSoft}` }} title={h} />)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("history.unchanged", { n: diff.kept.length })}</div>
                <div className="flex gap-1.5 flex-wrap min-h-[28px]">
                  {diff.kept.map((h) => <div key={h} className="w-7 h-7 rounded-md" style={{ background: h, border: `1px solid ${t.borderSoft}` }} title={h} />)}
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: mockup preview ============================== */
function shiftLightness(hex, delta) {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb({ h, s, l: clamp(l + delta, 0, 100) }));
}
/**
 * Maps a free-form role list onto the five slots the mockup renderers
 * understand. Anything the user has not defined falls back to a sensible
 * value pulled from the palette, so a two-role set still renders a full
 * interface instead of breaking.
 */
function rolesToMockupShape(roles: ColorRole[], palette: any[], mode: string) {
  const pick = (kinds: string[]) => roles.find((r) => kinds.includes(r.kind))?.hex;
  const fallbackBg = mode === "dark" ? "#111827" : "#F7F9FC";
  const background = pick(["background"]) || pick(["neutral"]) || fallbackBg;
  const primary = pick(["primary"]) || pick(["secondary"]) || palette[0]?.hex || "#3D32B8";
  const accent = pick(["accent"]) || pick(["tertiary"]) || palette[1]?.hex || "#00C7C2";
  const surface = pick(["surface"]) || shiftLightness(background, mode === "dark" ? 6 : -4);
  const text =
    pick(["text"]) ||
    (contrastRatio("#FFFFFF", background) > contrastRatio("#0A0A0A", background) ? "#FFFFFF" : "#0A0A0A");
  return { background, surface, primary, accent, text };
}

/**
 * The role editor.
 *
 * A role list is something the user owns: add as many as the project needs,
 * remove the ones it does not, rename them, choose what kind each one is, and
 * reorder them. Every kind carries sensible behavior when auto-assigning, and
 * anything not covered can be set to custom and named freely.
 */
function ColorRolesEditor({ roles, setRoles, palette, mode, pushToast, showChecks = true }) {
  const { tr } = useI18n();
  const t = useT();
  const [newKind, setNewKind] = useState("secondary");
  const [presetId, setPresetId] = useState("classic");

  const applyPreset = (id) => {
    const preset = ROLE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setPresetId(id);
    setRoles(rolesFromPreset(preset.kinds, palette.map((c: any) => c.hex), mode));
    pushToast(tr("roles.presetApplied", { name: tr(`roles.preset.${preset.id}.label`).replace(/\s*\(.*\)$/, "") }), "check");
  };

  const addRole = () => {
    const kind = kindById(newKind);
    setRoles([
      ...roles,
      { id: kitUid(), kind: kind.id, label: kind.label, hex: palette[0]?.hex || "#888888", locked: false },
    ]);
  };

  const update = (id, patch) => setRoles(roles.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id) => setRoles(roles.filter((r) => r.id !== id));
  const move = (index, delta) => {
    const next = [...roles];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setRoles(next);
  };
  const reassign = () => {
    setRoles(assignRoles(roles, palette.map((c: any) => c.hex), mode));
    pushToast(tr("roles.reassigned"), "check");
  };

  const checks = useMemo(() => checkRoles(roles, mode), [JSON.stringify(roles), mode]);
  const failing = checks.filter((c) => c.level === "fail").length;
  const warning = checks.filter((c) => c.level === "warn").length;

  const exportPayload = (kind: "css" | "tokens" | "json") => {
    if (kind === "css") return rolesToCssVariables(roles);
    if (kind === "tokens") return rolesToDesignTokens(roles);
    return rolesToJson(roles);
  };
  const copyExport = (kind: "css" | "tokens" | "json") => {
    copyToClipboard(exportPayload(kind));
    pushToast(kind === "css" ? tr("roles.cssCopied") : kind === "tokens" ? tr("roles.tokensCopied") : tr("roles.jsonCopied"), "check");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("roles.startFrom")}</span>
          <Select value={presetId} onChange={applyPreset} options={ROLE_PRESETS.map((p) => ({ id: p.id, label: tr(`roles.preset.${p.id}.label`) }))} />
        </div>
        <Btn size="sm" variant="subtle" icon={RefreshCw} onClick={reassign}>{tr("roles.assignFromPalette")}</Btn>
        <div className="flex items-center gap-1.5 ml-auto">
          <Select value={newKind} onChange={setNewKind} options={ROLE_KINDS.map((k) => ({ id: k.id, label: tr("roles.addKind", { name: tr(`roles.kind.${k.id}.label`) }) }))} />
          <Btn size="sm" variant="primary" icon={Plus} onClick={addRole}>{tr("roles.addRole")}</Btn>
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {ROLE_PRESETS.some((p) => p.id === presetId) ? tr(`roles.preset.${presetId}.blurb`) : ""} {tr("roles.editorNote")}
      </p>

      <div className="space-y-2">
        {roles.length === 0 && (
          <EmptyState icon={Tags} title={tr("roles.noRoles")} body={tr("roles.noRolesBody")} />
        )}
        {roles.map((role, index) => {
          const kind = kindById(role.kind);
          return (
            <div key={role.id} className="flex items-center gap-2 p-2 rounded-xl flex-wrap" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
              <div className="flex flex-col gap-0.5 shrink-0">
                <button onClick={() => move(index, -1)} disabled={index === 0} className="disabled:opacity-25" title={tr("workflow.moveUp")} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1 }}>
                  <ChevronUp size={13} style={{ color: t.textTertiary }} />
                </button>
                <button onClick={() => move(index, 1)} disabled={index === roles.length - 1} className="disabled:opacity-25" title={tr("workflow.moveDown")} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, lineHeight: 1 }}>
                  <ChevronDown size={13} style={{ color: t.textTertiary }} />
                </button>
              </div>

              <AdvancedColorPicker
                value={role.hex}
                swatches={palette.map((c: any) => c.hex)}
                size={32} rounded="rounded-lg"
                title={tr("roles.colorFor", { name: roleLabelBlank(role) })}
                onChange={(hex) => update(role.id, { hex })}
              />

              <input
                value={role.label}
                onChange={(e) => update(role.id, { label: e.target.value })}
                placeholder={tr(`roles.kind.${kind.id}.label`)}
                className="w-32 px-2 py-1.5 rounded-lg text-[12.5px] outline-none"
                style={{ background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
              />

              <Select
                value={role.kind}
                onChange={(v) => update(role.id, { kind: v, label: role.label.trim() === kind.label ? kindById(v).label : role.label })}
                options={ROLE_KINDS.map((k) => ({ id: k.id, label: tr(`roles.kind.${k.id}.label`) }))}
              />

              <span className="text-[10.5px] px-2 py-1 rounded-md hidden md:inline-block" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO }} title={tr(`roles.kind.${kind.id}.hint`)}>
                {role.hex}
              </span>

              <div className="flex items-center gap-1.5 ml-auto">
                <IconBtn
                  icon={role.locked ? Lock : Unlock}
                  title={role.locked ? tr("roles.unlockRole") : tr("roles.lockRole")}
                  size={26}
                  active={role.locked}
                  onClick={() => update(role.id, { locked: !role.locked })}
                />
                <IconBtn icon={Trash2} title={tr("roles.removeRole")} size={26} danger onClick={() => remove(role.id)} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("css")} disabled={roles.length === 0}>{tr("roles.copyCssVariables")}</Btn>
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("tokens")} disabled={roles.length === 0}>{tr("roles.copyDesignTokens")}</Btn>
        <Btn size="sm" variant="subtle" icon={Copy} onClick={() => copyExport("json")} disabled={roles.length === 0}>{tr("roles.copyJson")}</Btn>
      </div>

      {showChecks && roles.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("roles.checks")}</span>
            {failing > 0 ? (
              <Pill tone="danger" icon={AlertTriangle}>{tr("roles.toFix", { n: failing })}</Pill>
            ) : warning > 0 ? (
              <Pill tone="warning" icon={AlertTriangle}>{tr("roles.toReview", { n: warning })}</Pill>
            ) : (
              <Pill tone="success" icon={Check}>{tr("roles.allClear")}</Pill>
            )}
            <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("roles.nRoles", { n: roles.length })}</span>
          </div>
          <div className="space-y-1.5">
            {checks.map((c, i) => (
              <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                <div className="w-5 h-5 rounded-md shrink-0 mt-0.5" style={{ background: c.hex, border: `1px solid ${t.borderSoft}` }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[12px] mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{c.label}</div>
                  <div className="text-[11px] leading-snug" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{c.note}</div>
                </div>
                {typeof c.ratio === "number" && (
                  <span
                    className="text-[11.5px] shrink-0"
                    style={{ color: c.level === "fail" ? t.danger : c.level === "warn" ? t.warning : t.textSecondary, fontFamily: FONT_MONO }}
                  >
                    {c.ratio.toFixed(2)}:1
                  </span>
                )}
                {typeof c.ratio !== "number" && (
                  <span className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: c.level === "warn" ? t.warning : c.level === "info" ? t.textTertiary : t.success }} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
function MockupLanding({ roles }) {
  const { tr } = useI18n();
  const muted = `${roles.text}99`;
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: roles.background, border: `1px solid ${roles.surface}` }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ background: roles.surface }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg" style={{ background: roles.primary }} />
          <span className="text-[13px] font-semibold" style={{ color: roles.text, fontFamily: FONT_DISPLAY }}>Brandline</span>
        </div>
        <div className="hidden sm:flex items-center gap-5 text-[12px]" style={{ color: muted, fontFamily: FONT_BODY }}>
          <span>{tr("mockup.navProduct")}</span><span>{tr("mockup.navPricing")}</span><span>{tr("mockup.navDocs")}</span>
        </div>
        <span className="text-[12px] font-medium px-3.5 py-1.5 rounded-lg" style={{ background: roles.primary, color: "#fff", fontFamily: FONT_BODY }}>{tr("mockup.signUp")}</span>
      </div>

      <div className="px-8 py-14 text-center">
        <div className="inline-block text-[11px] font-medium px-2.5 py-1 rounded-full mb-4" style={{ background: `${roles.accent}22`, color: roles.accent, fontFamily: FONT_BODY }}>{tr("mockup.badge")}</div>
        <div className="text-[32px] font-bold leading-tight mb-3 max-w-lg mx-auto" style={{ color: roles.text, fontFamily: FONT_DISPLAY }}>{tr("mockup.headline")}</div>
        <p className="text-[14px] mb-7 max-w-md mx-auto leading-relaxed" style={{ color: muted, fontFamily: FONT_BODY }}>{tr("mockup.subhead")}</p>
        <div className="flex items-center justify-center gap-3">
          <span className="text-[13px] font-medium px-5 py-2.5 rounded-xl" style={{ background: roles.primary, color: "#fff", fontFamily: FONT_BODY }}>{tr("mockup.getStartedFree")}</span>
          <span className="text-[13px] font-medium px-5 py-2.5 rounded-xl" style={{ background: "transparent", color: roles.text, border: `1px solid ${muted}`, fontFamily: FONT_BODY }}>{tr("mockup.watchDemo")}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-8 pb-12">
        {[
          { icon: Sparkles, title: tr("mockup.feature1Title"), body: tr("mockup.feature1Body") },
          { icon: Contrast, title: tr("mockup.feature2Title"), body: tr("mockup.feature2Body") },
          { icon: Workflow, title: tr("mockup.feature3Title"), body: tr("mockup.feature3Body") },
        ].map((f, i) => (
          <div key={i} className="rounded-2xl p-5" style={{ background: roles.surface }}>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${roles.accent}22` }}>
              <f.icon size={16} style={{ color: roles.accent }} />
            </div>
            <div className="text-[13.5px] font-semibold mb-1" style={{ color: roles.text, fontFamily: FONT_DISPLAY }}>{f.title}</div>
            <div className="text-[12px] leading-relaxed" style={{ color: muted, fontFamily: FONT_BODY }}>{f.body}</div>
          </div>
        ))}
      </div>

      <div className="px-8 py-4 text-center text-[11px]" style={{ background: roles.surface, color: muted, fontFamily: FONT_BODY }}>
        {tr("mockup.copyright")}
      </div>
    </div>
  );
}

function MockupDashboard({ roles }) {
  const { tr } = useI18n();
  const muted = `${roles.text}99`;
  const stats = [
    { label: tr("mockup.statActiveProjects"), value: "24", delta: `+3 ${tr("mockup.thisWeek")}` },
    { label: tr("mockup.statPaletteExports"), value: "312", delta: `+58 ${tr("mockup.thisWeek")}` },
    { label: tr("mockup.statAccessibilityScore"), value: "94%", delta: "+2pt" },
  ];
  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: roles.background, border: `1px solid ${roles.surface}` }}>
      <div className="flex items-center justify-between px-6 py-4" style={{ background: roles.surface }}>
        <span className="text-[13px] font-semibold" style={{ color: roles.text, fontFamily: FONT_DISPLAY }}>{tr("mockup.dashboard")}</span>
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium px-3 py-1.5 rounded-lg" style={{ background: roles.primary, color: "#fff", fontFamily: FONT_BODY }}>{tr("mockup.newProject")}</span>
          <div className="w-7 h-7 rounded-full" style={{ background: roles.accent }} />
        </div>
      </div>
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {stats.map((s, i) => (
            <div key={i} className="rounded-xl p-4" style={{ background: roles.surface }}>
              <div className="text-[11px] mb-1.5" style={{ color: muted, fontFamily: FONT_BODY }}>{s.label}</div>
              <div className="text-[22px] font-bold mb-1" style={{ color: roles.text, fontFamily: FONT_DISPLAY }}>{s.value}</div>
              <div className="text-[10.5px] font-medium" style={{ color: roles.accent, fontFamily: FONT_MONO }}>{s.delta}</div>
            </div>
          ))}
        </div>
        <div className="rounded-xl overflow-hidden" style={{ background: roles.surface }}>
          <div className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide" style={{ color: muted, fontFamily: FONT_MONO, borderBottom: `1px solid ${roles.background}` }}>{tr("mockup.recentActivity")}</div>
          {[tr("mockup.activity1"), tr("mockup.activity2"), tr("mockup.activity3"), tr("mockup.activity4")].map((row, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: i > 0 ? `1px solid ${roles.background}` : "none" }}>
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: roles.primary }} />
              <span className="text-[12.5px]" style={{ color: roles.text, fontFamily: FONT_BODY }}>{row}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MockupTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [template, setTemplate] = useState("landing");
  const paletteHexes = colors.map((c) => c.hex).join(",");
  const [roles, setRoles] = useState(() => rolesFromPreset(["primary", "secondary", "accent", "background", "surface", "text"], colors.map((c) => c.hex), "dark"));

  // Re-assign the unlocked roles whenever the palette or the light/dark choice
  // changes. Locked roles keep whatever they were set to.
  useEffect(() => {
    setRoles((prev) => {
      if (prev.length === 0) {
        return rolesFromPreset(["primary", "secondary", "accent", "background", "surface", "text"], colors.map((c) => c.hex), mode);
      }
      return assignRoles(prev, colors.map((c) => c.hex), mode);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteHexes, mode]);

  const preview = rolesToMockupShape(roles, colors, mode);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("mockup.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.mockup")}</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("mockup.intro")}
          </p>
        </div>
        <SegButton options={[{ id: "landing", label: tr("mockup.landing") }, { id: "dashboard", label: tr("mockup.dashboard") }]} value={template} onChange={setTemplate} size="md" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
        <div className="space-y-4 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <SegButton options={[{ id: "dark", label: tr("mockup.darkSurface") }, { id: "light", label: tr("mockup.lightSurface") }]} value={mode} onChange={setMode} size="md" />
            <Pill>{tr("mockup.rolesAssigned", { n: roles.length })}</Pill>
          </div>
          {template === "landing" ? <MockupLanding roles={preview} /> : <MockupDashboard roles={preview} />}
          <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("mockup.roleMappingNote")}
          </p>
        </div>

        <div className="space-y-4">
          <Panel title={tr("mockup.colorsUsed")} eyebrow={tr("mockup.colorsUsedEyebrow")}>
            <div className="space-y-2">
              {[
                { label: tr("roles.kind.background.label"), hex: preview.background },
                { label: tr("roles.kind.surface.label"), hex: preview.surface },
                { label: tr("roles.kind.primary.label"), hex: preview.primary },
                { label: tr("roles.kind.accent.label"), hex: preview.accent },
                { label: tr("roles.kind.text.label"), hex: preview.text },
              ].map((row) => (
                <div key={row.label} className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-md shrink-0" style={{ background: row.hex, border: `1px solid ${t.borderSoft}` }} />
                  <span className="text-[12px] flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{row.label}</span>
                  <span className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{row.hex}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Panel title={tr("roles.title")} eyebrow={tr("mockup.rolesEyebrow")}>
        <ColorRolesEditor roles={roles} setRoles={setRoles} palette={colors} mode={mode} pushToast={pushToast} />
      </Panel>
    </div>
  );
}
/* ============================== tab: export center ============================== */
function ExportCenterTab({ colors, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const hexList = colors.map((c) => c.hex);

  const textFormats = [
    { id: "css", label: tr("export.formatCss"), ext: "css", desc: tr("export.formatCssDesc"), content: paletteToCss(hexList) },
    { id: "scss", label: tr("export.formatScss"), ext: "scss", desc: tr("export.formatScssDesc"), content: paletteToScss(hexList) },
    { id: "tailwind", label: tr("export.formatTailwind"), ext: "js", desc: tr("export.formatTailwindDesc"), content: paletteToTailwind(hexList) },
    { id: "tokens", label: tr("export.formatTokens"), ext: "json", desc: tr("export.formatTokensDesc"), content: paletteToDesignTokens(hexList) },
    { id: "swift", label: "Swift / UIColor", ext: "swift", desc: tr("export.formatSwiftDesc"), content: paletteToSwift(hexList) },
    { id: "android", label: "Android colors.xml", ext: "xml", desc: tr("export.formatAndroidDesc"), content: paletteToAndroidXml(hexList) },
    { id: "gpl", label: tr("export.formatGpl"), ext: "gpl", desc: tr("export.formatGplDesc"), content: paletteToGpl(hexList) },
    { id: "json", label: "JSON", ext: "json", desc: tr("export.formatJsonDesc"), content: paletteToJson(hexList) },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("export.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.exportcenter")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("export.intro", { n: colors.length })}
        </p>
      </div>

      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("export.nativeSection")}</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Panel title={tr("export.aseTitle")} eyebrow={tr("export.aseEyebrow")}>
            <p className="text-[12px] mb-3 leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
              {tr("export.aseBody")}
            </p>
            <Btn variant="primary" icon={Download} onClick={() => { const ok = downloadAse(hexList, "verynie-palette.ase"); pushToast(ok ? tr("export.downloadedAse") : tr("export.aseFailed"), ok ? "check" : "info"); }}>{tr("export.downloadAse")}</Btn>
          </Panel>
          <Panel title={tr("export.pngTitle")} eyebrow={tr("export.pngEyebrow")}>
            <div className="flex rounded-lg overflow-hidden mb-3" style={{ border: `1px solid ${t.borderSoft}`, height: 40 }}>
              {hexList.map((h, i) => <div key={i} className="flex-1" style={{ background: h }} />)}
            </div>
            <Btn variant="primary" icon={Download} onClick={() => { downloadPaletteImage(hexList, "verynie-palette.png"); pushToast(tr("export.downloadedPng"), "check"); }}>{tr("export.downloadPng")}</Btn>
          </Panel>
        </div>
      </div>

      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("export.codeSection")}</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {textFormats.map((f) => (
            <Panel
              key={f.id} title={f.label}
              action={
                <div className="flex gap-1 shrink-0">
                  <IconBtn icon={Copy} size={28} title={tr("common.copy")} onClick={() => { copyToClipboard(f.content); pushToast(tr("export.copiedFormat", { name: f.label }), "check"); }} />
                  <IconBtn icon={Download} size={28} title={tr("common.download")} onClick={() => { downloadTextFile(`verynie-palette.${f.ext}`, f.content); pushToast(tr("export.downloadedExt", { ext: f.ext }), "check"); }} />
                </div>
              }
            >
              <p className="text-[11.5px] mb-2.5 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{f.desc}</p>
              <pre className="text-[11px] rounded-lg p-2.5 overflow-y-auto whitespace-pre-wrap break-all max-h-28" style={{ background: t.surface2, color: t.textSecondary, fontFamily: FONT_MONO }}>{f.content}</pre>
            </Panel>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================== tab: ai assistant ============================== */
// The request itself is made from Rust (src-tauri/src/commands/ai.rs). Hosted
// providers read their key from the OS keychain; Ollama and LM Studio are
// local and need no key at all. See src/lib/ai.ts.
async function askVerynieAI(userMessage, paletteHexes, provider: AiProvider = "anthropic", options = {}) {
  return askVerynieAIDesktop(userMessage, paletteHexes, provider, options);
}

/* ============================== tab: ai assistant ============================== */

const AI_PROVIDERS = [
  { id: "anthropic", label: "Anthropic", local: false, blurb: "ai.blurb.anthropic" },
  { id: "openai", label: "OpenAI", local: false, blurb: "ai.blurb.openai" },
  { id: "ollama", label: "Ollama", local: true, blurb: "ai.blurb.ollama", defaultBase: "http://127.0.0.1:11434" },
  { id: "lmstudio", label: "LM Studio", local: true, blurb: "ai.blurb.lmstudio", defaultBase: "http://127.0.0.1:1234" },
];

function AITab({ colors, dispatch, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<AiProvider>("anthropic");
  const [keyStatus, setKeyStatus] = useState(null);
  const [models, setModels] = useState([]);
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [listingModels, setListingModels] = useState(false);
  const [modelError, setModelError] = useState("");

  const providerDef = AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
  const isLocal = providerDef.local;

  useEffect(() => {
    let cancelled = false;
    if (!isTauri()) { setKeyStatus({}); return; }
    listApiKeyStatus().then((rows) => {
      if (cancelled) return;
      const map = {};
      rows.forEach((r) => { map[r.provider] = r.hasKey; });
      setKeyStatus(map);
    }).catch(() => { if (!cancelled) setKeyStatus({}); });
    return () => { cancelled = true; };
  }, []);

  // Restore the last provider, model and server address used. These are
  // preferences rather than data, so they live in the small key-value store.
  useEffect(() => {
    if (!window.storage) return;
    let cancelled = false;
    (async () => {
      try {
        const savedProvider = await window.storage.get("prefs:aiProvider", false);
        if (!cancelled && savedProvider?.value) {
          const known = AI_PROVIDERS.some((p) => p.id === savedProvider.value);
          // Membership already checked above, so narrowing here is safe.
          if (known) setProvider(savedProvider.value as AiProvider);
        }
      } catch (e) {}
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!window.storage) return;
    let cancelled = false;
    (async () => {
      try {
        const [savedModel, savedBase] = await Promise.all([
          window.storage.get(`prefs:aiModel:${provider}`, false),
          window.storage.get(`prefs:aiBase:${provider}`, false),
        ]);
        if (cancelled) return;
        setModel(savedModel?.value || "");
        setBaseUrl(savedBase?.value || providerDef.defaultBase || "");
        setModels([]);
        setModelError("");
      } catch (e) {}
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const chooseProvider = (id) => {
    setProvider(id);
    setModelError("");
    if (window.storage) window.storage.set("prefs:aiProvider", id, false);
  };
  const chooseModel = (value) => {
    setModel(value);
    if (window.storage) window.storage.set(`prefs:aiModel:${provider}`, value, false);
  };
  const changeBase = (value) => {
    setBaseUrl(value);
    if (window.storage) window.storage.set(`prefs:aiBase:${provider}`, value, false);
  };

  const refreshModels = async () => {
    if (!isTauri()) {
      // Browser preview only: the model list comes from Rust, so say so
      // instead of looking like the button did nothing.
      setModelError(tr("ai.listNeedsDesktop"));
      return;
    }
    setListingModels(true);
    setModelError("");
    try {
      const list = await listLocalModels(provider, baseUrl);
      setModels(list);
      if (list.length > 0 && !list.includes(model)) chooseModel(list[0]);
      pushToast(list.length === 1 ? tr("ai.foundModelsOne") : tr("ai.foundModels", { n: list.length }), "check");
    } catch (e) {
      setModels([]);
      setModelError((e && e.message) || tr("ai.serverUnreachable"));
    } finally {
      setListingModels(false);
    }
  };

  const send = async (text = null) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    setMessages((prev) => [...prev, { role: "user", content: msg }]);
    setInput("");
    setLoading(true);
    try {
      const result = await askVerynieAI(msg, colors.map((c) => c.hex), provider, { model, baseUrl });
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: result.message || tr("ai.fallbackReply"),
        colors: result.type === "palette" ? result.colors : null,
      }]);
    } catch (e) {
      const raw = (e && e.message) || String(e) || "";
      let friendly;
      if (/no .* api key saved/i.test(raw)) {
        friendly = tr("ai.errNoKey", { name: providerDef.label });
      } else if (isLocal && /could not reach|is the server running/i.test(raw)) {
        friendly = tr("ai.errLocalDown", { name: providerDef.label, url: baseUrl || providerDef.defaultBase });
      } else if (isLocal && /model/i.test(raw)) {
        friendly = tr("ai.errModel");
      } else if (/json/i.test(raw)) {
        friendly = tr("ai.errFormat");
      } else {
        friendly = tr("ai.errGeneric");
      }
      setMessages((prev) => [...prev, { role: "assistant", content: friendly, error: true }]);
    } finally {
      setLoading(false);
    }
  };

  const missingKey = !isLocal && keyStatus && keyStatus[provider] === false;
  const modelReady = !isLocal || Boolean(model);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-5">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("ai.engine")}</div>
        <h1 className="text-[22px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.ai")}</h1>
        <p className="text-[12.5px] max-w-xl leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("ai.intro")}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {AI_PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => chooseProvider(p.id)}
            title={tr(p.blurb)}
            className="px-3 py-1.5 rounded-lg text-[12px] flex items-center gap-1.5"
            style={{
              background: provider === p.id ? t.accent : t.surface2,
              color: provider === p.id ? t.onAccent : t.textSecondary,
              border: `1px solid ${provider === p.id ? t.accent : t.borderSoft}`,
              fontFamily: FONT_BODY,
            }}
          >
            {p.label}
            {p.local && <span className="text-[9.5px] px-1.5 py-0.5 rounded" style={{ background: provider === p.id ? "rgba(0,0,0,0.18)" : t.surface }}>{tr("ai.localBadge")}</span>}
          </button>
        ))}
      </div>

      <Panel title={tr("ai.setup", { name: providerDef.label })} eyebrow={isLocal ? tr("ai.eyebrowLocal") : tr("ai.eyebrowHosted")}>
        <p className="text-[12px] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(providerDef.blurb)}</p>

        {isLocal ? (
          <div className="space-y-3">
            <div>
              <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("ai.serverAddress")}</div>
              <div className="flex gap-2">
                <input
                  value={baseUrl}
                  onChange={(e) => changeBase(e.target.value)}
                  placeholder={providerDef.defaultBase}
                  className="flex-1 px-3 py-2 rounded-lg text-[12.5px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
                />
                <Btn variant="subtle" icon={RefreshCw} onClick={() => changeBase(providerDef.defaultBase)}>{tr("ai.default")}</Btn>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("ai.model")}</span>
                <Btn size="sm" variant="subtle" icon={listingModels ? Loader2 : ListTree} onClick={refreshModels} disabled={listingModels}>
                  {listingModels ? tr("ai.looking") : tr("ai.listInstalled")}
                </Btn>
              </div>
              {models.length > 0 ? (
                <Select value={model} onChange={chooseModel} options={models.map((m) => ({ id: m, label: m }))} style={{ width: "100%" }} />
              ) : (
                <input
                  value={model}
                  onChange={(e) => chooseModel(e.target.value)}
                  placeholder={tr("ai.modelPlaceholder")}
                  className="w-full px-3 py-2 rounded-lg text-[12.5px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
                />
              )}
              {modelError && (
                <p className="text-[11.5px] mt-2 leading-relaxed" style={{ color: t.warning, fontFamily: FONT_BODY }}>{modelError}</p>
              )}
              <p className="text-[11px] mt-2 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                {tr("ai.localAccuracyNote")}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {missingKey ? (
              <Pill tone="warning" icon={KeyRound}>{tr("ai.noKeyPill", { name: providerDef.label })}</Pill>
            ) : keyStatus && keyStatus[provider] ? (
              <Pill tone="success" icon={ShieldCheck}>{tr("ai.keyInKeychain")}</Pill>
            ) : (
              <Pill tone="default">{tr("ai.keyStatusUnknown")}</Pill>
            )}
          </div>
        )}
      </Panel>

      {messages.length === 0 && (
        <EmptyState
          icon={Sparkles}
          title={tr("ai.emptyTitle")}
          body={tr("ai.emptyBody")}
          action={
            <div className="flex flex-wrap gap-2 justify-center max-w-md">
              {AI_SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="px-3 py-1.5 rounded-full text-[12px]" style={{ background: t.surface2, color: t.textSecondary, border: `1px solid ${t.borderSoft}`, fontFamily: FONT_BODY }}>
                  {tr(s)}
                </button>
              ))}
            </div>
          }
        />
      )}

      <div className="space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[82%] rounded-2xl px-4 py-3" style={{ background: m.role === "user" ? t.accent : t.surface2, color: m.role === "user" ? t.onAccent : t.textPrimary }}>
              <p className="text-[13.5px] leading-relaxed" style={{ fontFamily: FONT_BODY }}>{m.content}</p>
              {m.colors && m.colors.length > 0 && (
                <div>
                  <div className="flex gap-1.5 mt-3 mb-2.5">
                    {m.colors.map((hex, ci) => <div key={ci} className="flex-1 h-10 rounded-lg" style={{ background: hex, border: "1px solid rgba(0,0,0,0.15)" }} title={hex} />)}
                  </div>
                  <Btn size="sm" variant="primary" icon={Check} onClick={() => { dispatch({ type: "REPLACE_ALL", colors: m.colors }); pushToast(tr("toast.appliedToPalette"), "check"); }}>
                    {tr("intelligence.applyToPalette")}
                  </Btn>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 flex items-center gap-2" style={{ background: t.surface2 }}>
              <Loader2 size={14} className="animate-spin" style={{ color: t.textTertiary }} />
              <span className="text-[12.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("ai.workingOnIt")}</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sticky bottom-0 pt-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={modelReady ? tr("ai.askPlaceholder") : tr("ai.pickModelFirst")}
          className="flex-1 px-3.5 py-2.5 rounded-xl outline-none text-[13.5px]"
          style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <IconBtn icon={Send} title={tr("ai.send")} onClick={() => send()} size={40} style={{ background: t.accent, color: t.onAccent }} />
      </div>
    </div>
  );
}
/* The brand-strategy heuristics now live in src/lib/brandEngine.ts, together
   with the reverse direction (choose a brief, get the colors that fit it). */
/* ============================== brand brief (the reverse direction) ==============================

   The panels below answer "what does this palette say?". This answers the
   question people actually walk in with: "I want it to say this, so what
   should the palette be?". Pick an archetype, a suitability, or both at once,
   and the same six dimensions get searched in the other direction.

   The search is step by step on purpose. World, then family, then tone, then
   the colors themselves, each level showing only its own best fit, so the
   answer arrives in pieces small enough to judge.
   ============================================================================== */

function BrandBrief({ dispatch, setInspectedHex, pushToast }) {
  const { tr } = useI18n();
  const t = useT();
  const [archetypeId, setArchetypeId] = useState("");
  const [industryId, setIndustryId] = useState("");
  const [mode, setMode] = useState("combos");
  const [path, setPath] = useState([]);

  const weights = useMemo(() => briefWeights(archetypeId || null, industryId || null), [archetypeId, industryId]);
  const target = useMemo(() => (weights ? briefTarget(weights) : null), [weights]);
  const solos = useMemo(() => (weights ? rankSolos(weights, 80) : []), [weights]);
  const combos = useMemo(
    () => (weights ? rankCombos(weights, solos.slice(0, 44), generateHarmonyPalette, 12) : []),
    [weights, solos]
  );

  // Changing the brief invalidates wherever you had walked to.
  useEffect(() => { setPath([]); }, [archetypeId, industryId]);

  const node = path.length ? findNode(path[path.length - 1]) : null;
  const chain = useMemo(() => path.map((id) => findNode(id)).filter(Boolean), [path]);
  const level = node ? (node.children || []) : COLOR_ROOT;
  const isColorLevel = level.length > 0 && level.every((c) => !c.children || c.children.length === 0);
  const ranked = useMemo(() => {
    if (!weights || !node) return [];
    return collectLeavesUnique(node)
      .map((l) => ({ id: l.id, name: l.name, hex: l.hex, score: fitOf(l.hex, weights) }))
      .sort((a, b) => b.score - a.score);
  }, [node, weights]);

  const pick = (hex, name) => {
    setInspectedHex(hex);
    pushToast(tr("brand.sentToInspector", { name: name ? tWord(tr, `families.name.${name}`, name) : hex }), "check");
  };
  const addSolo = (hex, name) => {
    dispatch({ type: "APPEND_MANY", colors: [hex] });
    pushToast(tr("brand.addedToPalette", { name: name ? tWord(tr, `families.name.${name}`, name) : hex }), "check");
  };
  const loadCombo = (combo) => {
    dispatch({ type: "REPLACE_ALL", colors: combo.colors });
    pushToast(tr("brand.comboLoaded"), "check");
  };
  const addCombo = (combo) => {
    dispatch({ type: "APPEND_MANY", colors: combo.colors });
    pushToast(tr("brand.colorsAdded", { n: combo.colors.length }), "check");
  };

  // Both halves of the brief, spelled out before you commit to anything.
  const chosenArchetype = ARCHETYPES.find((a) => a.id === archetypeId) || null;
  const chosenIndustry = INDUSTRIES.find((i) => i.id === industryId) || null;
  const lean = weights ? strongestDims(weights, 3) : [];

  const quickBriefs = [
    { label: tr("brand.briefRulerLuxury"), a: "ruler", i: "luxury" },
    { label: tr("brand.briefSageFinance"), a: "sage", i: "finance" },
    { label: tr("brand.briefJesterKids"), a: "jester", i: "kids" },
    { label: tr("brand.briefCaregiverHealth"), a: "caregiver", i: "health" },
    { label: tr("brand.briefExplorerSports"), a: "explorer", i: "sports" },
    { label: tr("brand.briefCreatorCreative"), a: "creator", i: "creative" },
  ];

  return (
    <Panel
      eyebrow={tr("brand.briefEyebrow")}
      title={tr("brand.briefTitle")}
      action={weights ? (
        <Btn size="sm" variant="subtle" icon={X} onClick={() => { setArchetypeId(""); setIndustryId(""); }}>{tr("brand.clearBrief")}</Btn>
      ) : null}
    >
      <p className="text-[12px] leading-relaxed mb-4 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {tr("brand.briefIntro")}
      </p>

      <div className="grid sm:grid-cols-2 gap-3 mb-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.archetypeLabel")}</div>
          <Select
            value={archetypeId}
            onChange={setArchetypeId}
            options={[{ id: "", label: tr("brand.anyDirection") }, ...ARCHETYPES.map((a) => ({ id: a.id, label: tr(`brand.archetype.${a.id}.name`) }))]}
            style={{ width: "100%" }}
          />
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.suitabilityLabel")}</div>
          <Select
            value={industryId}
            onChange={setIndustryId}
            options={[{ id: "", label: tr("brand.anySuitability") }, ...INDUSTRIES.map((i) => ({ id: i.id, label: tr(`brand.industry.${i.id}.name`) }))]}
            style={{ width: "100%" }}
          />
        </div>
      </div>

      {(chosenArchetype || chosenIndustry) && (
        <div className="rounded-xl p-4 mb-4" style={{ background: `${t.accent}0F`, border: `1px solid ${t.accent}44` }}>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
            {tr("brand.briefHeading")}
          </div>

          {chosenArchetype && (
            <div className="mb-3">
              <div className="flex items-baseline gap-2 flex-wrap mb-1">
                <span className="text-[14px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`brand.archetype.${archetypeId}.name`)}</span>
                {chosenArchetype.canon && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO }}>
                    {tr("brand.booksCallThis", { canon: tr(`brand.archetype.${archetypeId}.canon`) })}
                  </span>
                )}
              </div>
              <p className="text-[12px] leading-relaxed mb-2" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`brand.archetype.${archetypeId}.means`)}</p>
              {chosenArchetype.says && (
                <p className="text-[12px] italic mb-2" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("brand.whatItPromises", { says: tr(`brand.archetype.${archetypeId}.says`) })}</p>
              )}
              {chosenArchetype.goodFor && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {chosenArchetype.goodFor.map((g, gi) => (
                    <span key={g} className="text-[10.5px] px-1.5 py-0.5 rounded" style={{ background: t.surface2, color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`brand.archetype.${archetypeId}.goodFor.${gi}`)}</span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {chosenArchetype.watchOut && (
                  <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("brand.watchOut", { v: tr(`brand.archetype.${archetypeId}.watchOut`) })}</span>
                )}
                {chosenArchetype.examples && (
                  <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.usualSuspects", { v: chosenArchetype.examples.map((e, ei) => tr(`brand.archetype.${archetypeId}.examples.${ei}`)).join(", ") })}</span>
                )}
              </div>
            </div>
          )}

          {chosenIndustry && (
            <div className="mb-3">
              <div className="flex items-baseline gap-2 flex-wrap mb-1">
                <span className="text-[14px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`brand.industry.${industryId}.name`)}</span>
                <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.suitabilityTag")}</span>
              </div>
              <p className="text-[12px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`brand.industry.${industryId}.means`)}</p>
            </div>
          )}

          {chosenArchetype && chosenIndustry && (
            <p className="text-[11px] mb-3" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("brand.bothAveraged")}
            </p>
          )}

          {lean.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.leansOn")}</span>
              {lean.map((x) => (
                <span
                  key={x.dim}
                  className="text-[10.5px] px-1.5 py-0.5 rounded"
                  style={{ background: t.surface, color: t.textSecondary, fontFamily: FONT_MONO }}
                  title={tr(`brand.dim.${x.dim}.hint`)}
                >
                  {tr(`brand.dim.${x.dim}.label`)} {x.w > 0 ? tr("brand.dimHigh") : tr("brand.dimLow")}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {!weights && (
        <div className="rounded-xl p-4" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <div className="text-[12.5px] mb-2.5" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
            {tr("brand.pickOneOrStart")}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {quickBriefs.map((q) => (
              <button
                key={q.label}
                onClick={() => { setArchetypeId(q.a); setIndustryId(q.i); }}
                className="px-2.5 py-1.5 rounded-lg text-[11.5px]"
                style={{ background: t.surface, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {target && (
        <>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
            {tr("brand.askingFor")}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">
            {DIM_ORDER.map((d) => (
              <div key={d} className="rounded-lg px-2.5 py-2" style={{ background: t.surface2 }}>
                <div className="text-[9.5px] uppercase tracking-wide mb-1.5 truncate" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(`brand.dim.${d}.label`)}</div>
                <div className="h-1.5 rounded-full overflow-hidden mb-1.5" style={{ background: t.surface }}>
                  <div className="h-full rounded-full" style={{ width: `${target[d]}%`, background: `linear-gradient(90deg, ${t.primary}, ${t.accent})` }} />
                </div>
                <div className="text-[10.5px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{target[d]}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <SegButton
              options={[{ id: "combos", label: tr("brand.combos") }, { id: "solos", label: tr("brand.singleColors") }]}
              value={mode}
              onChange={setMode}
            />
            <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {mode === "combos"
                ? tr("brand.comboCount", { n: combos.length })
                : tr("brand.soloCount", { n: solos.length })}
            </span>
          </div>

          {mode === "combos" ? (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
              {combos.map((combo) => (
                <BriefComboCard
                  key={combo.id}
                  combo={combo}
                  onPick={(hex, name) => pick(hex, name)}
                  onLoad={() => loadCombo(combo)}
                  onAddAll={() => addCombo(combo)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  {tr("brand.bestTwelve")}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                  {solos.slice(0, 12).map((c) => (
                    <BriefColorTile key={c.id} item={c} onPick={() => pick(c.hex, c.name)} onAdd={() => addSolo(c.hex, c.name)} />
                  ))}
                </div>
              </div>

              <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <CrumbButton label={tr("brand.everyColor")} active={!node} onSelect={() => setPath([])} />
                  {chain.map((b, i) => (
                    <span key={b.id} className="flex items-center gap-1.5">
                      <ChevronRight size={12} style={{ color: t.textTertiary }} />
                      <CrumbButton label={tWord(tr, `families.name.${b.name}`, b.name)} hex={b.hex} active={i === chain.length - 1} onSelect={() => setPath(path.slice(0, i + 1))} />
                    </span>
                  ))}
                </div>

                {isColorLevel ? (
                  <>
                    <div className="text-[11.5px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
                      {tr("brand.shadesOf", { n: ranked.length, name: tWord(tr, `families.name.${node.name}`, node.name) })}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                      {ranked.map((c) => (
                        <BriefColorTile key={c.id} item={c} onPick={() => pick(c.hex, c.name)} onAdd={() => addSolo(c.hex, c.name)} />
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {level.map((child) => (
                      <BriefBranchCard
                        key={child.id}
                        node={child}
                        weights={weights}
                        onOpen={() => setPath([...path, child.id])}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

/** One step of the walk. Shows its own best fit so you never choose blind. */
function BriefBranchCard({ node, weights, onOpen }) {
  const { tr } = useI18n();
  const t = useT();
  const leaves = collectLeavesUnique(node);
  const samples = leaves.slice(0, 18);
  const best = useMemo(() => bestInBranch(node, weights), [node, weights]);
  const hasBranches = !!(node.children && node.children.length && node.children[0].children && node.children[0].children.length);
  return (
    <button
      onClick={onOpen}
      className="text-left rounded-xl overflow-hidden transition-transform hover:-translate-y-0.5"
      style={{ background: t.surface, border: `1px solid ${t.borderSoft}` }}
    >
      <div className="h-14 flex">
        {samples.map((s, i) => (
          <span key={i} className="flex-1" style={{ background: s.hex }} />
        ))}
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-[12.5px] font-semibold flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tWord(tr, `families.name.${node.name}`, node.name)}</span>
          <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{leaves.length}</span>
        </div>
        {best && (
          <div className="flex items-center gap-1.5 mb-1.5">
            <span className="w-3.5 h-3.5 rounded shrink-0" style={{ background: best.hex, border: `1px solid ${t.borderSoft}` }} />
            <span className="text-[10.5px] truncate flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tWord(tr, `families.name.${best.name}`, best.name)}</span>
            <span className="text-[10.5px] font-medium" style={{ color: t.accent, fontFamily: FONT_MONO }}>{best.score}</span>
          </div>
        )}
        <span className="inline-flex items-center gap-1 text-[10.5px] font-medium" style={{ color: t.accent, fontFamily: FONT_BODY }}>
          {hasBranches ? tr("brand.narrowDown") : tr("brand.seeShades")}
          <ChevronRight size={11} />
        </span>
      </div>
    </button>
  );
}

/** A single color with the score it earned against the current brief. */
function BriefColorTile({ item, onPick, onAdd }) {
  const { tr } = useI18n();
  const t = useT();
  const name = colorDisplayName(item.hex, tr);
  const label = item.name ? tWord(tr, `families.name.${item.name}`, item.name) : name;
  return (
    <div className="rounded-xl overflow-hidden" style={{ background: t.surface, border: `1px solid ${t.borderSoft}` }}>
      <button
        onClick={onPick}
        className="w-full h-12 block relative"
        style={{ background: item.hex }}
        title={`${label} ${item.hex}`}
      >
        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded text-[9.5px] font-medium" style={{ background: "rgba(0,0,0,0.42)", color: "#fff", fontFamily: FONT_MONO }}>
          {item.score}
        </span>
      </button>
      <div className="px-2 py-1.5 flex items-center gap-1">
        <span className="text-[10px] flex-1 truncate" style={{ color: t.textSecondary, fontFamily: FONT_BODY }} title={label}>{label}</span>
        <button onClick={onAdd} title={tr("brand.addToActivePalette")} className="p-0.5 rounded">
          <Plus size={11} style={{ color: t.accent }} />
        </button>
      </div>
    </div>
  );
}


/** One ready-made set: swatches, how it reads, and the cost of taking it. */
function BriefComboCard({ combo, onPick, onLoad, onAddAll }) {
  const t = useT();
  const { tr } = useI18n();
  const harmonyLabel = (HARMONY_TYPES.find((h) => h.id === combo.harmony) || { label: combo.harmony }).label;
  return (
    <div className="rounded-xl p-3.5 flex flex-col gap-2.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
      <div className="flex items-center gap-2">
        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold" style={{ background: `${t.accent}1E`, color: t.accent, fontFamily: FONT_MONO }}>{combo.score}</span>
        <span className="text-[12px] font-medium flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(harmonyLabel)}</span>
        <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.spread", { v: Math.round(combo.spread * 100) })}</span>
      </div>

      <div className="flex gap-1.5">
        {combo.colors.map((hex, i) => (
          <button
            key={`${hex}-${i}`}
            onClick={() => onPick(hex, colorDisplayName(hex, tr))}
            className="flex-1 h-10 rounded-md"
            style={{ background: hex, border: `1px solid ${t.borderSoft}` }}
            title={`${colorDisplayName(hex, tr)} ${hex}`}
          />
        ))}
      </div>

      <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
        {tr("brand.comboBuiltOn", { name: tWord(tr, `families.name.${combo.baseName}`, combo.baseName), generated: colorDisplayName(combo.base, tr), n: combo.colors.length, fit: combo.fit })}
      </div>

      <div className="flex items-center gap-2 mt-auto">
        <Btn size="sm" variant="primary" icon={Check} onClick={onLoad} full>{tr("brand.loadThisCombo")}</Btn>
        <Btn size="sm" variant="subtle" icon={Plus} onClick={onAddAll}>{tr("common.add")}</Btn>
      </div>
    </div>
  );
}

/* ============================== tab: brand strategy ============================== */
function BrandStrategyTab({ colors, dispatch, setInspectedHex, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const paletteHexes = colors.map((c) => c.hex).join(",");
  const [roleMode, setRoleMode] = useState<"dark" | "light">("dark");
  const [roleList, setRoleList] = useState(() =>
    rolesFromPreset(["primary", "secondary", "accent", "neutral", "text"], colors.map((c) => c.hex), "dark")
  );

  useEffect(() => {
    setRoleList((prev) => assignRoles(prev, colors.map((c) => c.hex), roleMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paletteHexes, roleMode]);

  const avg = useMemo(() => averagePaletteScores(colors.map((c) => c.hex)), [colors.map((c) => c.hex).join(",")]);
  const archetypes = useMemo(() => scoreAgainst(avg, ARCHETYPES), [avg]);
  const industries = useMemo(() => scoreAgainst(avg, INDUSTRIES), [avg]);
  const [showAllDirections, setShowAllDirections] = useState(false);
  const [showAllSuitability, setShowAllSuitability] = useState(false);

  const byKind = (kind) => roleList.find((r) => r.kind === kind);
  const primary = byKind("primary") || byKind("secondary") || { hex: colors[0]?.hex || "#3D32B8" };
  const secondary = byKind("secondary") || byKind("tertiary") || { hex: colors[1]?.hex || colors[0]?.hex || "#111827" };
  const accent = byKind("accent") || { hex: colors[2]?.hex || colors[0]?.hex || "#00C7C2" };
  const onColor = (hex) => (contrastRatio(hex, "#FFFFFF") > contrastRatio(hex, "#111827") ? "#FFFFFF" : "#111827");

  const buildSummary = () => {
    const lines = [];
    lines.push(`# ${tr("brand.sumTitle")}`);
    lines.push(``);
    lines.push(`## ${tr("brand.sumReadsAs")}`);
    archetypes.slice(0, 3).forEach((a) => {
      const nm = tr(`brand.archetype.${a.id}.name`);
      const cn = a.canon ? tr(`brand.archetype.${a.id}.canon`) : "";
      lines.push(`- ${nm}${cn ? ` (${cn})` : ""}: ${a.score}/100`);
      if (a.means) lines.push(`  ${tr(`brand.archetype.${a.id}.means`)}`);
      if (a.watchOut) lines.push(`  ${tr("brand.watchOut", { v: tr(`brand.archetype.${a.id}.watchOut`) })}`);
    });
    lines.push(``);
    lines.push(`## ${tr("brand.suitability")}`);
    industries.slice(0, 6).forEach((ind) => lines.push(`- ${tr(`brand.industry.${ind.id}.name`)}: ${ind.score}/100`));
    lines.push(``);
    lines.push(`## ${tr("brand.sumRoles", { n: roleList.length })}`);
    roleList.forEach((r) => lines.push(`- ${roleLabelBlank(r)} (${r.kind}): ${r.hex} (${colorDisplayName(r.hex, tr)})`));
    return lines.join("\n");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.brand")}</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("brand.strategyIntro")}
        </p>
      </div>

      <BrandBrief dispatch={dispatch} setInspectedHex={setInspectedHex} pushToast={pushToast} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel
          eyebrow={tr("brand.readsAs")}
          title={tr("brand.directionTitle")}
          action={<span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.nRanked", { n: archetypes.length })}</span>}
        >
          <div className="space-y-2.5">
            {archetypes.slice(0, showAllDirections ? archetypes.length : 4).map((a, i) => (
              <div key={a.id} className="p-3.5 rounded-xl" style={{ background: i === 0 ? `${t.accent}14` : t.surface2, border: i === 0 ? `1px solid ${t.accent}55` : `1px solid transparent` }}>
                <div className="flex items-baseline justify-between gap-3 mb-1">
                  <span className="text-[13px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`brand.archetype.${a.id}.name`)}</span>
                  <span className="text-[12px] shrink-0" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{a.score}</span>
                </div>
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  {a.canon && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: t.surface, color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(`brand.archetype.${a.id}.canon`)}</span>}
                  <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.commonlyCalled")}</span>
                </div>
                <p className="text-[11.5px] leading-relaxed mb-2" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`brand.archetype.${a.id}.means`)}</p>
                {i === 0 && (
                  <div className="space-y-1.5 mb-2">
                    {a.says && <p className="text-[11.5px] italic" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>"{tr(`brand.archetype.${a.id}.says`)}"</p>}
                    {a.goodFor && (
                      <div className="flex flex-wrap gap-1.5">
                        {a.goodFor.map((g, gi) => (
                          <span key={g} className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: t.surface, color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`brand.archetype.${a.id}.goodFor.${gi}`)}</span>
                        ))}
                      </div>
                    )}
                    {a.watchOut && <p className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("brand.watchOut", { v: tr(`brand.archetype.${a.id}.watchOut`) })}</p>}
                    {a.examples && <p className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.usualSuspects", { v: a.examples.map((_, ei) => tr(`brand.archetype.${a.id}.examples.${ei}`)).join(", ") })}</p>}
                  </div>
                )}
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: t.surface }}>
                  <div className="h-full rounded-full" style={{ width: `${a.score}%`, background: `linear-gradient(90deg, ${t.primary}, ${t.accent})` }} />
                </div>
              </div>
            ))}
          </div>
          {archetypes.length > 4 && (
            <button
              onClick={() => setShowAllDirections((v) => !v)}
              className="mt-3 text-[11.5px]"
              style={{ color: t.accent, fontFamily: FONT_BODY }}
            >
              {showAllDirections ? tr("brand.showFewer") : tr("brand.showAllDirections", { n: archetypes.length })}
            </button>
          )}
        </Panel>

        <Panel
          eyebrow={tr("brand.suitability")}
          title={tr("brand.categoryFit")}
          action={<span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.nRanked", { n: industries.length })}</span>}
        >
          <div className="space-y-2.5">
            {industries.slice(0, showAllSuitability ? industries.length : 8).map((ind) => (
              <div key={ind.id}>
                <ScoreBar label={tr(`brand.industry.${ind.id}.name`)} value={ind.score} />
                {(showAllSuitability || ind.score >= 60) && ind.means && (
                  <p className="text-[11px] mt-1 -mt-1" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`brand.industry.${ind.id}.means`)}</p>
                )}
              </div>
            ))}
          </div>
          {industries.length > 8 && (
            <button
              onClick={() => setShowAllSuitability((v) => !v)}
              className="mt-3.5 text-[11.5px]"
              style={{ color: t.accent, fontFamily: FONT_BODY }}
            >
              {showAllSuitability ? tr("brand.showFewer") : tr("brand.showAllCategories", { n: industries.length })}
            </button>
          )}
        </Panel>
      </div>

      <Panel
        title={tr("roles.title")}
        eyebrow={tr("brand.rolesEyebrow")}
        action={<Btn
          variant="subtle" size="sm" icon={Copy}
          onClick={() => { copyToClipboard(buildSummary()); pushToast(tr("brand.summaryCopied"), "check"); }}
        >{tr("brand.copySummary")}</Btn>}
      >
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <span className="text-[11px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.previewSurface")}</span>
          <SegButton options={[{ id: "dark", label: tr("settings.themeDark") }, { id: "light", label: tr("settings.themeLight") }]} value={roleMode} onChange={setRoleMode} />
        </div>

        <ColorRolesEditor roles={roleList} setRoles={setRoleList} palette={colors} mode={roleMode} pushToast={pushToast} />

        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mt-6 mb-3" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("brand.livePreview")}</div>
        <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }}>
          <div className="h-14 flex items-center justify-between px-5" style={{ background: primary.hex }}>
            <span className="text-[13px] font-semibold" style={{ color: onColor(primary.hex), fontFamily: FONT_DISPLAY }}>Brand</span>
            <div className="w-7 h-7 rounded-full" style={{ background: accent.hex }} />
          </div>
          <div className="p-6" style={{ background: t.surface }}>
            <h4 className="text-[15px] font-semibold mb-1.5" style={{ color: secondary.hex, fontFamily: FONT_DISPLAY }}>{tr("brand.previewHeadline")}</h4>
            <p className="text-[12.5px] mb-4 max-w-sm" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
              {tr("brand.previewBody")}
            </p>
            <button className="px-4 py-2 rounded-lg text-[12.5px] font-medium" style={{ background: accent.hex, color: onColor(accent.hex), fontFamily: FONT_BODY }}>
              {tr("brand.previewCta")}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ============================== tab: projects ============================== */
function SaveProjectModal({ onClose, onSave }) {
  const t = useT();
  const { tr } = useI18n();
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  return (
    <ModalShell onClose={onClose} width={440}>
      <div className="p-5">
        <h3 className="text-[15px] font-semibold mb-3" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("project.saveTitle")}</h3>
        <input
          autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("project.namePlaceholder")}
          className="w-full px-3 py-2.5 rounded-lg outline-none text-[13px] mb-2.5"
          style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <textarea
          value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tr("project.notesPlaceholder")} rows={3}
          className="w-full px-3 py-2.5 rounded-lg outline-none text-[13px] mb-4 resize-none"
          style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        <div className="flex gap-2 justify-end">
          <Btn variant="ghost" onClick={onClose}>{tr("common.cancel")}</Btn>
          <Btn variant="primary" icon={Save} onClick={() => name.trim() && onSave(name.trim(), notes.trim())}>{tr("project.saveTitle")}</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function ProjectCard({ project, onLoad, onDelete, onExport }) {
  const t = useT();
  const { tr } = useI18n();
  const created = useMemo(() => { try { return new Date(project.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch (e) { return ""; } }, [project.createdAt]);
  return (
    <div className="rounded-2xl p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
      <div className="flex gap-1 mb-3">
        {project.colors.map((hex, i) => <div key={i} className="flex-1 h-10 first:rounded-l-lg last:rounded-r-lg" style={{ background: hex }} />)}
      </div>
      <div className="flex items-start justify-between mb-1">
        <span className="text-[13.5px] font-semibold truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{project.name}</span>
        <span className="text-[10.5px] shrink-0 ml-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{created}</span>
      </div>
      {project.notes && <p className="text-[11.5px] mb-3 line-clamp-2" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{project.notes}</p>}
      <div className="flex items-center gap-1.5 mt-2">
        <Btn size="sm" variant="subtle" icon={Check} onClick={onLoad}>{tr("project.load")}</Btn>
        <IconBtn icon={Download} size={30} title={tr("project.exportJson")} onClick={onExport} />
        <IconBtn icon={Trash2} size={30} danger title={tr("common.delete")} onClick={onDelete} />
      </div>
    </div>
  );
}

function ProjectsTab({ projects, currentColors, currentHarmonyType, onSaveProject, onLoadProject, onDeleteProject, onExportProject, onImportProject, onBackupAll, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const [showSave, setShowSave] = useState(false);
  const fileRef = useRef(null);
  const backupRef = useRef(null);

  const handleImportFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = typeof e.target.result === "string" ? e.target.result : "";
        const parsed = JSON.parse(text);
        onImportProject(parsed);
        pushToast(tr("project.imported"), "check");
      } catch (err) {
        pushToast(tr("project.importBad"), "info");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("project.engine")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("nav.projects")}</h1>
          <p className="text-[12px] mt-1 max-w-md" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("project.intro")}</p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { handleImportFile(e.target.files[0]); e.target.value = ""; }} />
          <Btn
            variant="subtle" icon={Upload}
            onClick={async () => {
              if (isTauri()) {
                const parsed = await openJsonFileNative();
                if (parsed) { onImportProject(parsed); pushToast(tr("project.imported"), "check"); }
              } else if (fileRef.current) {
                fileRef.current.click();
              }
            }}
          >
            {tr("common.import")}
          </Btn>
          <Btn variant="outline" icon={Download} onClick={onBackupAll}>{tr("project.backupAll")}</Btn>
          <Btn variant="primary" icon={Save} onClick={() => setShowSave(true)}>{tr("project.saveCurrent")}</Btn>
        </div>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={tr("project.emptyTitle")}
          body={tr("project.emptyBody")}
          action={<Btn variant="primary" icon={Save} onClick={() => setShowSave(true)}>{tr("project.saveCurrent")}</Btn>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((p) => (
            <ProjectCard
              key={p.id} project={p}
              onLoad={() => { onLoadProject(p.id); pushToast(tr("palette.loaded", { name: p.name }), "check"); }}
              onDelete={() => onDeleteProject(p.id)}
              onExport={() => onExportProject(p.id)}
            />
          ))}
        </div>
      )}

      {showSave && (
        <SaveProjectModal
          onClose={() => setShowSave(false)}
          onSave={(name, notes) => { onSaveProject(name, notes); setShowSave(false); pushToast(tr("project.saved"), "check"); }}
        />
      )}
    </div>
  );
}

/* ============================== color science: Lab + delta-E ============================== */
function srgbChannelToLinear(c) {
  c = c / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function rgbToXyz({ r, g, b }) {
  const rl = srgbChannelToLinear(r), gl = srgbChannelToLinear(g), bl = srgbChannelToLinear(b);
  return {
    x: (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) * 100,
    y: (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) * 100,
    z: (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) * 100,
  };
}
const REF_WHITE = { x: 95.047, y: 100.0, z: 108.883 }; // D65
function xyzToLab({ x, y, z }) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / REF_WHITE.x), fy = f(y / REF_WHITE.y), fz = f(z / REF_WHITE.z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}
function hexToLab(hex) { return xyzToLab(rgbToXyz(hexToRgb(hex))); }

function linearToSrgbChannel(c) {
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return clamp(v * 255, 0, 255);
}
function xyzToRgb({ x, y, z }) {
  x /= 100; y /= 100; z /= 100;
  const rl = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
  const gl = x * -0.9692660 + y * 1.8760108 + z * 0.0415560;
  const bl = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;
  return { r: linearToSrgbChannel(rl), g: linearToSrgbChannel(gl), b: linearToSrgbChannel(bl) };
}
function labToXyz({ l, a, b }) {
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const finv = (t) => { const t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; };
  return { x: finv(fx) * REF_WHITE.x, y: finv(fy) * REF_WHITE.y, z: finv(fz) * REF_WHITE.z };
}
function labToRgb(lab) { return xyzToRgb(labToXyz(lab)); }
function labToHex(lab) { return rgbToHex(labToRgb(lab)); }
function mixLab(hexA, hexB, t) {
  const a = hexToLab(hexA), b = hexToLab(hexB);
  return labToHex({ l: a.l + (b.l - a.l) * t, a: a.a + (b.a - a.a) * t, b: a.b + (b.b - a.b) * t });
}
/* Expands user-placed gradient stops into many Lab-interpolated micro-stops so the
   rendered CSS gradient is perceptually smooth instead of relying on the browser's
   native sRGB interpolation (which visibly muddies hue-distant transitions). */
function expandStopsPerceptual(sortedStops, stepsPerSegment = 10) {
  if (sortedStops.length < 2) return sortedStops;
  const out = [];
  for (let i = 0; i < sortedStops.length - 1; i++) {
    const a = sortedStops[i], b = sortedStops[i + 1];
    for (let s = 0; s <= stepsPerSegment; s++) {
      if (i > 0 && s === 0) continue; // avoid duplicate boundary stop
      const t = s / stepsPerSegment;
      out.push({ hex: mixLab(a.hex, b.hex, t), pos: a.pos + (b.pos - a.pos) * t });
    }
  }
  return out;
}

function deltaE76(labA, labB) {
  return Math.sqrt((labA.l - labB.l) ** 2 + (labA.a - labB.a) ** 2 + (labA.b - labB.b) ** 2);
}

/* ============================== data-visualization palette generation ============================== */
/* Categorical: greedy maximin selection in CIE Lab, each new color is the candidate
   that maximizes its minimum distance to every color already picked, so no two
   categories in a chart legend end up confusable, even with many categories. */
function generateCategoricalPalette(n, seedHue = 0) {
  const candidates = [];
  for (let h = 0; h < 360; h += 12) {
    for (const l of [40, 55, 68]) candidates.push(rgbToHex(hslToRgb({ h, s: 68, l })));
  }
  const picked = [rgbToHex(hslToRgb({ h: seedHue, s: 68, l: 50 }))];
  while (picked.length < n) {
    let best = null, bestMinDist = -1;
    for (const c of candidates) {
      if (picked.includes(c)) continue;
      let minDist = Infinity;
      for (const p of picked) minDist = Math.min(minDist, deltaE2000(hexToLab(c), hexToLab(p)));
      if (minDist > bestMinDist) { bestMinDist = minDist; best = c; }
    }
    if (!best) break;
    picked.push(best);
  }
  return picked;
}
/* Sequential: a single hue interpolated through Lab space between a pale and a deep
   anchor, for representing magnitude (heatmaps, choropleths). */
function generateSequentialPalette(baseHex, n) {
  const { h, s } = rgbToHsl(hexToRgb(baseHex));
  const lightAnchor = rgbToHex(hslToRgb({ h, s: Math.max(15, s - 40), l: 94 }));
  const darkAnchor = rgbToHex(hslToRgb({ h, s: Math.min(100, s + 10), l: 18 }));
  const out = [];
  for (let i = 0; i < n; i++) out.push(mixLab(lightAnchor, darkAnchor, n === 1 ? 0 : i / (n - 1)));
  return out;
}
/* Diverging: two hues Lab-interpolated toward a shared neutral midpoint, for data
   that diverges from a baseline (profit/loss, temperature anomaly). */
function generateDivergingPalette(hueA, hueB, n) {
  const darkA = rgbToHex(hslToRgb({ h: hueA, s: 62, l: 40 }));
  const darkB = rgbToHex(hslToRgb({ h: hueB, s: 62, l: 40 }));
  const neutral = "#F1F1F1";
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    out.push(t < 0.5 ? mixLab(darkA, neutral, t / 0.5) : mixLab(neutral, darkB, (t - 0.5) / 0.5));
  }
  return out;
}
/* Worst-case perceptual distance between any two swatches after simulating each of
   the three colorblind types, the single most important number for a chart palette. */
function dataVizColorblindFloor(hexList) {
  const types = ["protanopia", "deuteranopia", "tritanopia"];
  let worst = Infinity;
  for (const type of types) {
    for (let i = 0; i < hexList.length; i++) {
      for (let j = i + 1; j < hexList.length; j++) {
        const d = deltaE2000(hexToLab(simulateColorBlind(hexList[i], type)), hexToLab(simulateColorBlind(hexList[j], type)));
        worst = Math.min(worst, d);
      }
    }
  }
  return worst === Infinity ? 100 : worst;
}
function deltaE94(labA, labB) {
  const K1 = 0.045, K2 = 0.015;
  const c1 = Math.sqrt(labA.a ** 2 + labA.b ** 2);
  const c2 = Math.sqrt(labB.a ** 2 + labB.b ** 2);
  const dC = c1 - c2;
  const dL = labA.l - labB.l;
  const dA = labA.a - labB.a;
  const dB = labA.b - labB.b;
  const dH2 = dA * dA + dB * dB - dC * dC;
  const dH = dH2 > 0 ? Math.sqrt(dH2) : 0;
  const sC = 1 + K1 * c1;
  const sH = 1 + K2 * c1;
  return Math.sqrt(dL * dL + (dC / sC) * (dC / sC) + (dH / sH) * (dH / sH));
}
function deltaE2000(labA, labB) {
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const { l: L1, a: a1raw, b: b1 } = labA;
  const { l: L2, a: a2raw, b: b2 } = labB;

  const C1raw = Math.sqrt(a1raw * a1raw + b1 * b1);
  const C2raw = Math.sqrt(a2raw * a2raw + b2 * b2);
  const Cbar = (C1raw + C2raw) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));

  const a1 = a1raw * (1 + G);
  const a2 = a2raw * (1 + G);
  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);

  const h1 = (a1 === 0 && b1 === 0) ? 0 : ((deg(Math.atan2(b1, a1)) % 360) + 360) % 360;
  const h2 = (a2 === 0 && b2 === 0) ? 0 : ((deg(Math.atan2(b2, a2)) % 360) + 360) % 360;

  const dL = L2 - L1;
  const dC = C2 - C1;

  let dh;
  if (C1 * C2 === 0) dh = 0;
  else if (Math.abs(h2 - h1) <= 180) dh = h2 - h1;
  else if (h2 - h1 > 180) dh = h2 - h1 - 360;
  else dh = h2 - h1 + 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(rad(dh) / 2);

  const Lbar = (L1 + L2) / 2;
  const CbarP = (C1 + C2) / 2;
  let hbar;
  if (C1 * C2 === 0) hbar = h1 + h2;
  else if (Math.abs(h1 - h2) <= 180) hbar = (h1 + h2) / 2;
  else if (h1 + h2 < 360) hbar = (h1 + h2 + 360) / 2;
  else hbar = (h1 + h2 - 360) / 2;

  const T = 1
    - 0.17 * Math.cos(rad(hbar - 30))
    + 0.24 * Math.cos(rad(2 * hbar))
    + 0.32 * Math.cos(rad(3 * hbar + 6))
    - 0.20 * Math.cos(rad(4 * hbar - 63));

  const dTheta = 30 * Math.exp(-Math.pow((hbar - 275) / 25, 2));
  const CbarP7 = Math.pow(CbarP, 7);
  const Rc = 2 * Math.sqrt(CbarP7 / (CbarP7 + Math.pow(25, 7)));
  const Sl = 1 + (0.015 * Math.pow(Lbar - 50, 2)) / Math.sqrt(20 + Math.pow(Lbar - 50, 2));
  const Sc = 1 + 0.045 * CbarP;
  const Sh = 1 + 0.015 * CbarP * T;
  const Rt = -Math.sin(rad(2 * dTheta)) * Rc;

  const termL = dL / Sl;
  const termC = dC / Sc;
  const termH = dH / Sh;
  return Math.sqrt(termL * termL + termC * termC + termH * termH + Rt * termC * termH);
}

function deltaEHex(hexA, hexB) {
  const labA = hexToLab(hexA), labB = hexToLab(hexB);
  return { e76: deltaE76(labA, labB), e94: deltaE94(labA, labB), e2000: deltaE2000(labA, labB) };
}
function interpretDeltaE(e, tr: (key: string, vars?: Record<string, string | number>) => string = (key) => key) {
  if (e < 1) return tWord(tr, "similarity.delta.imperceptible", "Imperceptible to the human eye");
  if (e < 2.3) return tWord(tr, "similarity.delta.jndThreshold", "Barely perceptible, near the just-noticeable-difference threshold");
  if (e < 10) return tWord(tr, "similarity.delta.atAGlance", "Perceptible at a glance");
  if (e < 49) return tWord(tr, "similarity.delta.clearlyDifferent", "Colors look clearly different, but related");
  return tWord(tr, "similarity.delta.entirelyDifferent", "Entirely different colors");
}

const NAMED_COLORS = [
  { name: "Black", hex: "#000000" }, { name: "White", hex: "#FFFFFF" }, { name: "Red", hex: "#FF0000" },
  { name: "Green", hex: "#008000" }, { name: "Blue", hex: "#0000FF" }, { name: "Yellow", hex: "#FFFF00" },
  { name: "Cyan", hex: "#00FFFF" }, { name: "Magenta", hex: "#FF00FF" }, { name: "Silver", hex: "#C0C0C0" },
  { name: "Gray", hex: "#808080" }, { name: "Maroon", hex: "#800000" }, { name: "Olive", hex: "#808000" },
  { name: "Purple", hex: "#800080" }, { name: "Teal", hex: "#008080" }, { name: "Navy", hex: "#000080" },
  { name: "Orange", hex: "#FFA500" }, { name: "Pink", hex: "#FFC0CB" }, { name: "Brown", hex: "#A52A2A" },
  { name: "Gold", hex: "#FFD700" }, { name: "Beige", hex: "#F5F5DC" }, { name: "Coral", hex: "#FF7F50" },
  { name: "Crimson", hex: "#DC143C" }, { name: "Indigo", hex: "#4B0082" }, { name: "Ivory", hex: "#FFFFF0" },
  { name: "Khaki", hex: "#F0E68C" }, { name: "Lavender", hex: "#E6E6FA" }, { name: "Lime", hex: "#00FF00" },
  { name: "Orchid", hex: "#DA70D6" }, { name: "Plum", hex: "#DDA0DD" }, { name: "Salmon", hex: "#FA8072" },
  { name: "Tan", hex: "#D2B48C" }, { name: "Turquoise", hex: "#40E0D0" }, { name: "Violet", hex: "#EE82EE" },
  { name: "Wheat", hex: "#F5DEB3" }, { name: "Chocolate", hex: "#D2691E" }, { name: "Tomato", hex: "#FF6347" },
  { name: "Steel Blue", hex: "#4682B4" }, { name: "Slate Gray", hex: "#708090" }, { name: "Sea Green", hex: "#2E8B57" },
  { name: "Royal Blue", hex: "#4169E1" }, { name: "Midnight Blue", hex: "#191970" }, { name: "Hot Pink", hex: "#FF69B4" },
  { name: "Forest Green", hex: "#228B22" }, { name: "Firebrick", hex: "#B22222" }, { name: "Dodger Blue", hex: "#1E90FF" },
  { name: "Dark Orange", hex: "#FF8C00" }, { name: "Dark Green", hex: "#006400" }, { name: "Dark Red", hex: "#8B0000" },
  { name: "Deep Pink", hex: "#FF1493" }, { name: "Aquamarine", hex: "#7FFFD4" }, { name: "Sky Blue", hex: "#87CEEB" },
  { name: "Spring Green", hex: "#00FF7F" }, { name: "Misty Rose", hex: "#FFE4E1" }, { name: "Powder Blue", hex: "#B0E0E6" },
];

function nearestNamedColors(hex, count = 3) {
  const lab = hexToLab(hex);
  return NAMED_COLORS
    .map((nc) => ({ ...nc, deltaE: deltaE2000(lab, hexToLab(nc.hex)) }))
    .sort((a, b) => a.deltaE - b.deltaE)
    .slice(0, count);
}

function paletteRedundancy(colors, threshold = 10) {
  const flagged = [];
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const e = deltaE2000(hexToLab(colors[i].hex), hexToLab(colors[j].hex));
      if (e < threshold) flagged.push({ a: colors[i], b: colors[j], deltaE: e });
    }
  }
  return flagged.sort((a, b) => a.deltaE - b.deltaE);
}

function diffPalettes(fromColors, toColors) {
  const fromHex = fromColors.map((c) => c.hex);
  const toHex = toColors.map((c) => c.hex);
  return {
    added: toHex.filter((h) => !fromHex.includes(h)),
    removed: fromHex.filter((h) => !toHex.includes(h)),
    kept: toHex.filter((h) => fromHex.includes(h)),
  };
}
function relativeTime(ts, tr: (key: string, vars?: Record<string, string | number>) => string = (key) => key) {
  const sec = Math.floor((Date.now() - ts) / 1000);
  if (sec < 5) return tr("history.justNow");
  if (sec < 60) return tr("history.secondsAgo", { n: sec });
  const min = Math.floor(sec / 60);
  if (min < 60) return tr("history.minutesAgo", { n: min });
  const hr = Math.floor(min / 60);
  if (hr < 24) return tr("history.hoursAgo", { n: hr });
  return tr("history.daysAgo", { n: Math.floor(hr / 24) });
}

/* ============================== palette health audit ============================== */
function detectHarmony(colors) {
  if (colors.length < 2) return null;
  const hues = colors.map((c) => rgbToHsl(hexToRgb(c.hex)).h);
  const base = hues[0];
  const candidates = HARMONY_TYPES.filter((h) => !["shades", "tints", "tones", "monochromatic"].includes(h.id));
  let best = null;
  for (const type of candidates) {
    const offsets = harmonyOffsets(type.id);
    let totalError = 0;
    for (const h of hues) {
      let minDist = Infinity;
      for (const off of offsets) {
        const expected = ((base + off) % 360 + 360) % 360;
        const dist = Math.min(Math.abs(h - expected), 360 - Math.abs(h - expected));
        minDist = Math.min(minDist, dist);
      }
      totalError += minDist;
    }
    const avgError = totalError / hues.length;
    if (!best || avgError < best.avgError) best = { id: type.id, label: type.label, avgError };
  }
  const confidence = clamp(1 - best.avgError / 60, 0, 1) * 100;
  return { ...best, confidence };
}
function paletteEvenness(colors) {
  if (colors.length < 2) return { avg: 0, min: 0, max: 0, stdDev: 0 };
  const dists = [];
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) dists.push(deltaE2000(hexToLab(colors[i].hex), hexToLab(colors[j].hex)));
  const avg = dists.reduce((a, b) => a + b, 0) / dists.length;
  const variance = dists.reduce((a, b) => a + (b - avg) ** 2, 0) / dists.length;
  return { avg, min: Math.min(...dists), max: Math.max(...dists), stdDev: Math.sqrt(variance) };
}
function colorblindCollapsePairs(colors, threshold = 8) {
  const types = ["protanopia", "deuteranopia", "tritanopia"];
  const flagged = [];
  for (const type of types) {
    for (let i = 0; i < colors.length; i++) {
      for (let j = i + 1; j < colors.length; j++) {
        const normalE = deltaE2000(hexToLab(colors[i].hex), hexToLab(colors[j].hex));
        if (normalE < 10) continue; // already similar in normal vision, not a colorblind-specific issue
        const simE = deltaE2000(hexToLab(simulateColorBlind(colors[i].hex, type)), hexToLab(simulateColorBlind(colors[j].hex, type)));
        if (simE < threshold) flagged.push({ a: colors[i], b: colors[j], type, normalE, simE });
      }
    }
  }
  return flagged;
}
function paletteHealthScore(colors) {
  const accPairs = colors.map((c) => ({ w: contrastRatio(c.hex, "#FFFFFF"), b: contrastRatio(c.hex, "#000000") }));
  const accScore = clamp((accPairs.filter((p) => p.w >= 4.5 || p.b >= 4.5).length / colors.length) * 100, 0, 100);

  const redundant = paletteRedundancy(colors, 10);
  const redundancyScore = clamp(100 - redundant.length * 25, 0, 100);

  const evenness = paletteEvenness(colors);
  const evennessScore = clamp((evenness.avg / 40) * 100, 0, 100);

  const cbCollapse = colorblindCollapsePairs(colors);
  const cbScore = clamp(100 - cbCollapse.length * 20, 0, 100);

  const overall = Math.round(accScore * 0.3 + redundancyScore * 0.25 + evennessScore * 0.2 + cbScore * 0.25);
  const grade = overall >= 90 ? "A" : overall >= 80 ? "B" : overall >= 70 ? "C" : overall >= 60 ? "D" : "F";

  return {
    overall, grade,
    accScore: Math.round(accScore), redundancyScore: Math.round(redundancyScore),
    evennessScore: Math.round(evennessScore), cbScore: Math.round(cbScore),
    redundant, cbCollapse, evenness, harmony: detectHarmony(colors),
  };
}
function healthReportText(colors, report, tr: (key: string, vars?: Record<string, string | number>) => string = (key) => key) {
  const lines = [
    `${tr("health.txtTitle")}`,
    `${tr("health.txtGenerated", { v: new Date().toLocaleString() })}`,
    ``,
    `${tr("health.txtOverall", { overall: report.overall, grade: report.grade })}`,
    ``,
    `${tr("health.txtColors", { v: colors.map((c) => c.hex).join(", ") })}`,
    ``,
    `${tr("health.txtAccessibility", { v: report.accScore })}`,
    report.redundant.length === 1
      ? `${tr("health.txtRedundancyOne", { v: report.redundancyScore })}`
      : `${tr("health.txtRedundancy", { v: report.redundancyScore, n: report.redundant.length })}`,
    `${tr("health.txtEvenness", { v: report.evennessScore, e: report.evenness.avg.toFixed(1) })}`,
    report.cbCollapse.length === 1
      ? `${tr("health.txtCollapseOne", { v: report.cbScore })}`
      : `${tr("health.txtCollapse", { v: report.cbScore, n: report.cbCollapse.length })}`,
    ``,
    report.harmony ? `${tr("health.txtHarmony", { label: tr(report.harmony.label), v: report.harmony.confidence.toFixed(0) })}` : "",
  ];
  return lines.join("\n");
}

/* ============================== tab: similarity ============================== */
function SimilarityTab({ colors, inspectedHex }) {
  const t = useT();
  const { tr } = useI18n();
  const [colorA, setColorA] = useState(inspectedHex || colors[0]?.hex || "#3D32B8");
  const [colorB, setColorB] = useState(colors[1]?.hex || "#00C7C2");

  const { e76, e94, e2000 } = deltaEHex(colorA, colorB);
  const nearest = useMemo(() => nearestNamedColors(colorA, 3), [colorA]);
  const redundant = useMemo(() => paletteRedundancy(colors, 12), [colors.map((c) => c.hex).join(",")]);

  const ColorPicker = ({ label, value, onChange }) => (
    <div className="flex items-center gap-2.5">
      <AdvancedColorPicker value={value} onChange={onChange} swatches={colors.map((c) => c.hex)} size={40} rounded="rounded-xl" title={tr("common.pickColor")} />
      <div>
        <div className="text-[10.5px] uppercase tracking-wide mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{label}</div>
        <input value={value} onChange={(e) => { const n = normalizeHex(e.target.value); onChange(n || e.target.value); }} className="text-[13px] bg-transparent outline-none w-24" style={{ color: t.textPrimary, fontFamily: FONT_MONO }} />
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("similarity.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("similarity.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("similarity.intro")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title={tr("similarity.compareTitle")}>
          <div className="flex items-center justify-between mb-5">
            <ColorPicker label={tr("similarity.colorA")} value={colorA} onChange={setColorA} />
            <IconBtn icon={Shuffle} title={tr("a11y.swap")} onClick={() => { setColorA(colorB); setColorB(colorA); }} />
            <ColorPicker label={tr("similarity.colorB")} value={colorB} onChange={setColorB} />
          </div>
          <div className="flex rounded-xl overflow-hidden mb-4" style={{ border: `1px solid ${t.borderSoft}` }}>
            <div className="flex-1 h-16" style={{ background: colorA }} />
            <div className="flex-1 h-16" style={{ background: colorB }} />
          </div>
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="p-3 rounded-xl text-center" style={{ background: t.surface2 }}>
              <div className="text-[19px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e76.toFixed(2)}</div>
              <div className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>ΔE · CIE76</div>
            </div>
            <div className="p-3 rounded-xl text-center" style={{ background: t.surface2 }}>
              <div className="text-[19px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e94.toFixed(2)}</div>
              <div className="text-[10.5px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>ΔE · CIE94</div>
            </div>
            <div className="p-3 rounded-xl text-center" style={{ background: `${t.accent}14`, border: `1px solid ${t.accent}33` }}>
              <div className="text-[19px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e2000.toFixed(2)}</div>
              <div className="text-[10.5px] uppercase tracking-wide" style={{ color: t.accent, fontFamily: FONT_MONO }}>ΔE · CIEDE2000</div>
            </div>
          </div>
          <Pill tone={e2000 < 2.3 ? "danger" : e2000 < 10 ? "warning" : "success"}>{interpretDeltaE(e2000, tr)}</Pill>
          <p className="text-[11px] mt-3 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("similarity.deltaExplainer")}
          </p>
        </Panel>

        <div className="space-y-6">
          <Panel title={tr("similarity.nearestTitle")} eyebrow={tr("similarity.nearestEyebrow", { v: colorA })}>
            <div className="space-y-2">
              {nearest.map((nc, i) => (
                <div key={nc.hex} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: i === 0 ? `${t.accent}14` : t.surface2 }}>
                  <div className="w-9 h-9 rounded-lg shrink-0" style={{ background: nc.hex, border: `1px solid ${t.borderSoft}` }} />
                  <div className="flex-1">
                    <div className="text-[13px] font-medium" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{nc.name}</div>
                    <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{nc.hex}</div>
                  </div>
                  <span className="text-[11.5px]" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>ΔE {nc.deltaE.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title={tr("similarity.redundancyTitle")} eyebrow={tr("similarity.redundancyEyebrow")}>
            {redundant.length === 0 ? (
              <div className="flex items-center gap-2 text-[12.5px]" style={{ color: t.success, fontFamily: FONT_BODY }}>
                <Check size={15} /> {tr("similarity.noRedundancy")}
              </div>
            ) : (
              <div className="space-y-2">
                {redundant.map((r, i) => (
                  <div key={i} className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: t.surface2 }}>
                    <div className="w-7 h-7 rounded-md" style={{ background: r.a.hex, border: `1px solid ${t.borderSoft}` }} />
                    <div className="w-7 h-7 rounded-md -ml-3" style={{ background: r.b.hex, border: `1px solid ${t.borderSoft}` }} />
                    <span className="text-[12px] flex-1" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr("similarity.mayLookSimilar", { a: r.a.hex, b: r.b.hex })}</span>
                    <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>ΔE {r.deltaE.toFixed(1)}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Panel title={tr("similarity.heatmapTitle")} eyebrow={tr("similarity.heatmapEyebrow")}>
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead>
              <tr>
                <th className="w-9" />
                {colors.map((c) => (
                  <th key={c.id} className="pb-1.5 px-0.5"><div className="w-9 h-9 rounded-md mx-auto" style={{ background: c.hex, border: `1px solid ${t.borderSoft}` }} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colors.map((rowC) => (
                <tr key={rowC.id}>
                  <td className="pr-1.5"><div className="w-9 h-9 rounded-md" style={{ background: rowC.hex, border: `1px solid ${t.borderSoft}` }} /></td>
                  {colors.map((colC) => {
                    if (rowC.id === colC.id) return <td key={colC.id} className="text-center px-0.5"><span style={{ color: t.textTertiary }}>-</span></td>;
                    const e = deltaE2000(hexToLab(rowC.hex), hexToLab(colC.hex));
                    const tone = e < 2.3 ? t.danger : e < 12 ? t.warning : t.success;
                    return (
                      <td key={colC.id} className="text-center px-0.5">
                        <span className="inline-block px-1.5 py-1 rounded text-[10.5px] font-medium" style={{ color: tone, background: `${tone}18`, fontFamily: FONT_MONO }}>{e.toFixed(1)}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] mt-3 leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("similarity.heatmapLegend")}
        </p>
      </Panel>
    </div>

  );
}
function LabsTab({ colors, inspectedHex }) {
  const t = useT();
  const { tr } = useI18n();
  const [baseHex, setBaseHex] = useState(inspectedHex || colors[0]?.hex || "#3D32B8");
  const [pairA, setPairA] = useState(colors[0]?.hex || "#3D32B8");
  const [pairB, setPairB] = useState(colors[1]?.hex || "#00C7C2");

  const { e76, e94, e2000 } = deltaEHex(pairA, pairB);
  const spread = Math.max(e76, e94, e2000) - Math.min(e76, e94, e2000);

  const MiniPicker = ({ label, value, onChange }) => (
    <div className="flex items-center gap-2">
      <AdvancedColorPicker value={value} onChange={onChange} swatches={colors.map((c) => c.hex)} size={32} rounded="rounded-lg" title={tr("common.pickColorNamed", { name: label })} />
      <div>
        <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{label}</div>
        <input value={value} onChange={(e) => onChange(normalizeHex(e.target.value) || e.target.value)} className="text-[12.5px] bg-transparent outline-none w-24" style={{ color: t.textPrimary, fontFamily: FONT_MONO }} />
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("labs.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("labs.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("labs.intro")}
        </p>
      </div>

      <Panel title={tr("labs.methodSpread")}>
        <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
          <MiniPicker label={tr("similarity.colorA")} value={pairA} onChange={setPairA} />
          <IconBtn icon={Shuffle} title={tr("a11y.swap")} onClick={() => { setPairA(pairB); setPairB(pairA); }} />
          <MiniPicker label={tr("similarity.colorB")} value={pairB} onChange={setPairB} />
        </div>
        <div className="grid grid-cols-3 gap-2 mb-3">
          <div className="p-3 rounded-xl text-center" style={{ background: t.surface2 }}>
            <div className="text-[18px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e76.toFixed(2)}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>CIE76</div>
          </div>
          <div className="p-3 rounded-xl text-center" style={{ background: t.surface2 }}>
            <div className="text-[18px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e94.toFixed(2)}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>CIE94</div>
          </div>
          <div className="p-3 rounded-xl text-center" style={{ background: `${t.accent}14`, border: `1px solid ${t.accent}33` }}>
            <div className="text-[18px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{e2000.toFixed(2)}</div>
            <div className="text-[10px] uppercase tracking-wide" style={{ color: t.accent, fontFamily: FONT_MONO }}>CIEDE2000</div>
          </div>
        </div>
        <p className="text-[12px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
          {tr("labs.spreadExplainer", { v: spread.toFixed(1) })}
          {spread < 1 ? tr("labs.agreeClose") : spread < 4 ? tr("labs.agreeModest") : tr("labs.agreeDiverge")}
        </p>
      </Panel>

      <Panel
        title={tr("labs.harmonyTitle")}
        action={
          <div className="flex items-center gap-2">
            <AdvancedColorPicker value={baseHex} onChange={setBaseHex} swatches={colors.map((c) => c.hex)} size={28} rounded="rounded-lg" title={tr("workflow.baseColor")} />
            <input value={baseHex} onChange={(e) => setBaseHex(normalizeHex(e.target.value) || e.target.value)} className="text-[12.5px] bg-transparent outline-none w-24 text-right" style={{ color: t.textPrimary, fontFamily: FONT_MONO }} />
          </div>
        }
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {HARMONY_TYPES.map((h) => {
            const swatches = generateHarmonyPalette(baseHex, h.id, 5);
            return (
              <div key={h.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }}>
                <div className="flex h-12">{swatches.map((c, i) => <div key={i} className="flex-1" style={{ background: c }} />)}</div>
                <div className="text-[10.5px] text-center py-1.5 px-1 truncate" style={{ background: t.surface, color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(h.label)}</div>
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

/* ============================== tab: batch processing ============================== */
function parseHexList(text) {
  return text.split(/[\n,]+/).map((s) => normalizeHex(s.trim())).filter(Boolean).slice(0, 500);
}
function batchToCsv(hexList) {
  const header = "hex,r,g,b,h,s,l,c,m,y,k";
  const rows = hexList.map((hex) => {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb);
    const cmyk = rgbToCmyk(rgb);
    return [hex, Math.round(rgb.r), Math.round(rgb.g), Math.round(rgb.b), Math.round(hsl.h), Math.round(hsl.s), Math.round(hsl.l), Math.round(cmyk.c), Math.round(cmyk.m), Math.round(cmyk.y), Math.round(cmyk.k)].join(",");
  });

  return [header, ...rows].join("\n");
}

function BatchTab({ colors, dispatch, pushToast }) {
  const t = useT();
  const { tr } = useI18n();
  const [rawList, setRawList] = useState(() => colors.map((c) => c.hex).join("\n"));
  const [genRaw, setGenRaw] = useState("#3D32B8\n#00C7C2\n#7446E8");
  const [genHarmony, setGenHarmony] = useState("analogous");
  const [genCount, setGenCount] = useState(4);

  const hexList = useMemo(() => parseHexList(rawList), [rawList]);
  const genBases = useMemo(() => parseHexList(genRaw), [genRaw]);
  const generatedRows = useMemo(
    () => genBases.map((base) => ({ base, colors: generateHarmonyPalette(base, genHarmony, genCount) })),
    [genBases.join(","), genHarmony, genCount]
  );

  const exportCsv = () => { copyToClipboard(batchToCsv(hexList)); pushToast(tr("batch.csvCopied"), "check"); };
  const downloadCsv = () => { downloadTextFile("verynie-batch.csv", batchToCsv(hexList), "text/csv"); pushToast(tr("batch.downloadedCsv"), "check"); };
  const applyAllGenerated = () => {
    const all = generatedRows.flatMap((r) => r.colors);
    if (all.length === 0) return;
    dispatch({ type: "APPEND_MANY", colors: all });
    pushToast(tr("batch.addedColors", { n: Math.min(all.length, 10) }), "check");
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("batch.engine")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("batch.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("batch.intro")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title={tr("batch.convertTitle")}>
          <textarea
            value={rawList}
            onChange={(e) => setRawList(e.target.value)}
            rows={5}
            placeholder="#3D32B8, #00C7C2, #7446E8"
            className="w-full px-3 py-2.5 rounded-xl text-[12.5px] outline-none resize-none mb-3"
            style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
          />
          <div className="flex items-center gap-2 mb-4">
            <Btn variant="subtle" size="sm" icon={Copy} onClick={exportCsv}>{tr("batch.copyCsv")}</Btn>
            <Btn variant="subtle" size="sm" icon={Download} onClick={downloadCsv}>{tr("batch.downloadCsv")}</Btn>
            <span className="text-[11.5px] ml-auto" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("batch.validColors", { n: hexList.length })}</span>
          </div>
          <div className="max-h-72 overflow-y-auto rounded-xl" style={{ border: `1px solid ${t.borderSoft}` }}>
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr style={{ background: t.surface2 }}>
                  {["", "HEX", "RGB", "HSL", "CMYK"].map((h) => (
                    <th key={h} className="text-left px-2.5 py-1.5 font-medium" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hexList.map((hex) => {
                  const rgb = hexToRgb(hex);
                  const hsl = rgbToHsl(rgb);
                  const cmyk = rgbToCmyk(rgb);
                  return (
                    <tr key={hex} style={{ borderTop: `1px solid ${t.borderSoft}` }}>
                      <td className="px-2.5 py-1.5"><div className="w-5 h-5 rounded" style={{ background: hex }} /></td>
                      <td className="px-2.5 py-1.5" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{hex}</td>
                      <td className="px-2.5 py-1.5" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{Math.round(rgb.r)}, {Math.round(rgb.g)}, {Math.round(rgb.b)}</td>
                      <td className="px-2.5 py-1.5" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{Math.round(hsl.h)}, {Math.round(hsl.s)}%, {Math.round(hsl.l)}%</td>
                      <td className="px-2.5 py-1.5" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{Math.round(cmyk.c)}, {Math.round(cmyk.m)}, {Math.round(cmyk.y)}, {Math.round(cmyk.k)}</td>
                    </tr>
                  );
                })}
                {hexList.length === 0 && (
                  <tr><td colSpan={5} className="text-center py-6" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("batch.emptyConvert")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title={tr("batch.generateTitle")}>
          <textarea
            value={genRaw}
            onChange={(e) => setGenRaw(e.target.value)}
            rows={4}
            placeholder={tr("batch.genPlaceholder")}
            className="w-full px-3 py-2.5 rounded-xl text-[12.5px] outline-none resize-none mb-3"
            style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_MONO }}
          />
          <div className="flex items-center gap-2 mb-4">
            <Select value={genHarmony} onChange={setGenHarmony} options={HARMONY_TYPES.map((h) => ({ id: h.id, label: tr(h.label) }))} />
            <input type="range" min={3} max={7} value={genCount} onChange={(e) => setGenCount(Number(e.target.value))} className="flex-1" />
            <span className="text-[11.5px] shrink-0" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("batch.perBase", { v: genCount })}</span>
          </div>
          <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
            {generatedRows.map((row) => (
              <div key={row.base} className="flex items-center gap-2">
                <div className="w-6 h-6 rounded shrink-0" style={{ background: row.base, border: `1px solid ${t.borderSoft}` }} />
                <div className="flex flex-1 rounded-lg overflow-hidden" style={{ border: `1px solid ${t.borderSoft}` }}>
                  {row.colors.map((c, i) => <div key={i} className="flex-1 h-7" style={{ background: c }} title={c} />)}
                </div>
              </div>
            ))}
            {generatedRows.length === 0 && <p className="text-[12px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("batch.emptyGenerate")}</p>}
          </div>
          <Btn variant="primary" icon={PlusCircle} onClick={applyAllGenerated} disabled={generatedRows.length === 0}>{tr("batch.addAll")}</Btn>
        </Panel>
      </div>
    </div>
  );
}

/* ============================== tab: theme studio ============================== */
/** A compact strip showing what a theme actually looks like, using its own tokens. */
function ThemeSwatchStrip({ tokens, height = 44, rounded = "rounded-lg" }: { tokens: ThemeTokens; height?: number; rounded?: string }) {
  return (
    <div className={`flex overflow-hidden ${rounded}`} style={{ height, border: `1px solid ${tokens.borderSoft}` }}>
      <div style={{ flex: 2, background: tokens.canvas }} />
      <div style={{ flex: 2, background: tokens.surface }} />
      <div style={{ flex: 2, background: tokens.surface2 }} />
      <div style={{ flex: 1, background: tokens.primary }} />
      <div style={{ flex: 1, background: tokens.primaryBright }} />
      <div style={{ flex: 1, background: tokens.accent }} />
      <div style={{ flex: 1, background: tokens.danger }} />
      <div style={{ flex: 1, background: tokens.textPrimary }} />
    </div>
  );
}

/** A tiny interface rendered entirely from a token set, for the gallery cards. */
function ThemeMiniPreview({ tokens }: { tokens: ThemeTokens }) {
  const { tr } = useI18n();
  return (
    <div className="rounded-xl p-3" style={{ background: tokens.canvas, border: `1px solid ${tokens.border}` }}>
      <div className="flex items-center gap-2 mb-2.5">
        <div className="w-5 h-5 rounded-md" style={{ background: tokens.primary }} />
        <div className="w-5 h-5 rounded-md" style={{ background: tokens.accent }} />
        <div className="flex-1 h-2 rounded-full" style={{ background: tokens.textTertiary, opacity: 0.5 }} />
      </div>
      <div className="rounded-lg p-2.5 mb-2" style={{ background: tokens.surface, border: `1px solid ${tokens.borderSoft}` }}>
        <div className="h-2 rounded-full mb-1.5 w-3/4" style={{ background: tokens.textPrimary }} />
        <div className="h-2 rounded-full w-1/2" style={{ background: tokens.textSecondary }} />
      </div>
      <div className="rounded-lg p-2 mb-2" style={{ background: tokens.surface2 }}>
        <div className="h-2 rounded-full w-2/3" style={{ background: tokens.textTertiary }} />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="px-2.5 py-1 rounded-md text-[9px] font-medium" style={{ background: tokens.accent, color: tokens.onAccent }}>{tr("theme.actionBtn")}</span>
        <span className="px-2.5 py-1 rounded-md text-[9px]" style={{ background: tokens.surface, color: tokens.textSecondary, border: `1px solid ${tokens.borderSoft}` }}>{tr("theme.secondary")}</span>
        <span className="w-2 h-2 rounded-full ml-auto" style={{ background: tokens.success }} />
        <span className="w-2 h-2 rounded-full" style={{ background: tokens.warning }} />
        <span className="w-2 h-2 rounded-full" style={{ background: tokens.danger }} />
      </div>
    </div>
  );
}

function ThemeStudioTab({
  mode, onSetMode, override, onApply, savedThemes, onSaveTheme, onUpdateTheme,
  onLoadTheme, onDeleteTheme, onDuplicateTheme, onExportTheme, onExportAll,
  onImportTheme, colors,
}) {
  const t = useT();
  const { tr } = useI18n();
  const fileRef = useRef(null);
  const [view, setView] = useState("editor");
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [working, setWorking] = useState(() => ({ ...(override || BASE_THEMES[mode]) }));

  // Re-seed the editor when the mode changes or a different theme is opened,
  // but never while the user is mid-edit on the same theme.
  useEffect(() => {
    setWorking({ ...(override || BASE_THEMES[mode]) });
    setEditingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const applyLive = (tokens) => {
    setWorking(tokens);
    onApply({ ...tokens });
  };

  const setToken = (key, hex) => applyLive({ ...working, [key]: hex });

  const diagnostics = useMemo(() => themeDiagnostics(working), [JSON.stringify(working)]);
  const separation = useMemo(() => brandSeparation(working.primary, working.accent), [working.primary, working.accent]);
  const failures = diagnostics.filter((d) => d.level !== "pass").length;

  const resetToBrand = () => { onApply(null); setWorking({ ...BASE_THEMES[mode] }); setEditingId(null); setName(""); };
  const startFromPreset = (preset: ThemePreset) => {
    onSetMode(preset.mode);
    setWorking({ ...preset.tokens });
    onApply({ ...preset.tokens });
    setEditingId(null);
    setName(preset.name);
  };
  const startFromPalette = () => {
    const p = colors[0]?.hex || BASE_THEMES[mode].primary;
    const a = colors[1]?.hex || colors[0]?.hex || BASE_THEMES[mode].accent;
    const tokens = themeFromBrand(mode, p, a);
    setWorking(tokens);
    onApply(tokens);
    setEditingId(null);
  };
  const openSaved = (th: SavedTheme) => {
    setWorking({ ...th.tokens });
    setEditingId(th.id);
    setName(th.name);
    if (th.mode !== mode) onSetMode(th.mode);
    setView("editor");
  };
  const saveCurrent = () => {
    const clean = name.trim();
    if (!clean) return;
    if (editingId && onUpdateTheme) onUpdateTheme(editingId, { name: clean, mode, tokens: { ...working } });
    else { onSaveTheme(clean, { mode, tokens: { ...working } }); }
    setName(clean);
  };

  const importFromFile = async () => {
    if (isTauri()) {
      const parsed = await openJsonFileNative();
      if (parsed) onImportTheme(parsed);
    } else if (fileRef.current) {
      fileRef.current.click();
    }
  };
  const readThemeFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = typeof e.target.result === "string" ? e.target.result : "";
        onImportTheme(JSON.parse(text));
      }
      catch (err) { onImportTheme(null); }
    };
    reader.readAsText(file);
  };

  const filtered = savedThemes.filter((th) => th.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("theme.studioTitle")}</div>
          <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("theme.title")}</h1>
          <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
            {tr("theme.intro")}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <SegButton options={[{ id: "editor", label: tr("theme.editorTab") }, { id: "gallery", label: tr("theme.galleryTab", { n: savedThemes.length }) }]} value={view} onChange={setView} size="md" />
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { readThemeFile(e.target.files[0]); e.target.value = ""; }} />
          <Btn size="sm" variant="subtle" icon={Upload} onClick={importFromFile}>{tr("common.import")}</Btn>
          <Btn size="sm" variant="subtle" icon={Download} onClick={onExportAll} disabled={savedThemes.length === 0}>{tr("theme.exportAll")}</Btn>
        </div>
      </div>

      {view === "gallery" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
            <Search size={14} style={{ color: t.textTertiary }} />
            <input
              value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("theme.searchPlaceholder")}
              className="flex-1 bg-transparent outline-none text-[13px]"
              style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
            />
          </div>

          {savedThemes.length === 0 ? (
            <EmptyState
              icon={Paintbrush}
              title={tr("theme.emptyTitle")}
              body={tr("theme.emptyBody")}
              action={<Btn variant="primary" icon={Pencil} onClick={() => setView("editor")}>{tr("theme.openEditor")}</Btn>}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((th) => {
                const active = override && override.primary === th.tokens.primary && override.accent === th.tokens.accent && th.mode === mode;
                return (
                  <div key={th.id} className="rounded-2xl overflow-hidden flex flex-col" style={{ background: t.surface, border: `1px solid ${active ? t.accent : t.border}` }}>
                    <div className="p-3">
                      <ThemeMiniPreview tokens={th.tokens} />
                    </div>
                    <div className="px-3 pb-3 flex-1 flex flex-col">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[13.5px] font-semibold truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{th.name}</span>
                        {active && <Pill tone="accent">{tr("theme.applied")}</Pill>}
                      </div>
                      <div className="text-[10.5px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                        {tr("theme.modeAndSummary", { mode: th.mode === "dark" ? tr("settings.themeDark") : tr("settings.themeLight"), v: themeSummary(th.tokens) })}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-auto">
                        <Btn size="sm" variant="primary" icon={Check} onClick={() => onLoadTheme(th.id)}>{tr("common.apply")}</Btn>
                        <Btn size="sm" variant="subtle" icon={Pencil} onClick={() => openSaved(th)}>{tr("common.edit")}</Btn>
                        <IconBtn icon={Copy} title={tr("common.duplicate")} size={26} onClick={() => onDuplicateTheme && onDuplicateTheme(th.id)} />
                        <IconBtn icon={Download} title={tr("theme.exportJson")} size={26} onClick={() => onExportTheme(th)} />
                        <IconBtn icon={Trash2} title={tr("common.delete")} size={26} danger onClick={() => onDeleteTheme(th.id)} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {savedThemes.length > 0 && filtered.length === 0 && (
            <EmptyState icon={Search} title={tr("theme.noMatchTitle")} body={tr("theme.noMatchBody", { name: query })} />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6">
          <div className="space-y-5 min-w-0">
            <Panel title={tr("theme.livePreview")} eyebrow={tr("theme.livePreviewEyebrow")} noPad>
              <div className="p-4" style={{ background: working.canvas }}>
                <div className="flex items-center gap-2 mb-4">
                  <svg width="40" height="40" viewBox="0 0 609.235 609.235" aria-hidden="true" style={{ display: "block" }}>
                    <path d={LOGO_PATH} fill={working.accent} />
                  </svg>
                  <span className="text-[13px] ml-1" style={{ color: working.textPrimary, fontFamily: FONT_DISPLAY }}>Verynie</span>
                  <span className="ml-auto text-[11px]" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>{mode === "dark" ? tr("settings.themeDark") : tr("settings.themeLight")}</span>
                </div>

                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <span className="px-3.5 py-2 rounded-lg text-[12px] font-medium" style={{ background: working.accent, color: working.onAccent, fontFamily: FONT_BODY }}>{tr("theme.primaryAction")}</span>
                  <span className="px-3.5 py-2 rounded-lg text-[12px]" style={{ background: working.surface2, color: working.textSecondary, border: `1px solid ${working.border}`, fontFamily: FONT_BODY }}>{tr("theme.secondary")}</span>
                  <span className="px-3.5 py-2 rounded-lg text-[12px]" style={{ background: working.surface, color: working.textPrimary, border: `1px solid ${working.border}`, fontFamily: FONT_BODY }}>{tr("theme.neutral")}</span>
                </div>

                <div className="rounded-xl p-3.5 mb-3" style={{ background: working.surface, border: `1px solid ${working.border}` }}>
                  <div className="h-2 rounded-full mb-2" style={{ width: "70%", background: `linear-gradient(90deg, ${working.primary}, ${working.accent})` }} />
                  <div className="text-[11px] mb-2" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>
                    {tr("theme.previewTokenNote")}
                  </div>
                  <div className="flex gap-1.5">
                    <span className="w-3 h-3 rounded-full" style={{ background: working.success }} />
                    <span className="w-3 h-3 rounded-full" style={{ background: working.warning }} />
                    <span className="w-3 h-3 rounded-full" style={{ background: working.danger }} />
                  </div>
                </div>

                <div className="rounded-xl p-3" style={{ background: working.surface2, border: `1px solid ${working.borderSoft}` }}>
                  <div className="text-[13px] mb-1" style={{ color: working.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("theme.previewHeading")}</div>
                  <div className="text-[12px] mb-1" style={{ color: working.textSecondary, fontFamily: FONT_BODY }}>{tr("theme.previewSupport")}</div>
                  <div className="text-[10.5px]" style={{ color: working.textTertiary, fontFamily: FONT_MONO }}>{tr("theme.previewLabel")}</div>
                </div>
              </div>
            </Panel>

            <Panel
              title={tr("theme.contrastChecks")}
              eyebrow={tr("theme.contrastChecksEyebrow")}
              action={failures === 0 ? <Pill tone="success" icon={Check}>{tr("roles.allClear")}</Pill> : <Pill tone="warning" icon={AlertTriangle}>{tr("roles.toReview", { n: failures })}</Pill>}
            >
              <div className="space-y-2">
                {diagnostics.map((d, i) => (
                  <div key={i} className="flex items-center gap-3 py-1.5" style={{ borderTop: i > 0 ? `1px solid ${t.borderSoft}` : "none" }}>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: d.level === "pass" ? t.success : d.level === "warn" ? t.warning : t.danger }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tWord(tr, `theme.diag.${i}.label`, d.label)}</div>
                      <div className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tWord(tr, `theme.diag.${i}.note`, d.note)}</div>
                    </div>
                    <span className="text-[12px] shrink-0" style={{ color: t.textSecondary, fontFamily: FONT_MONO }}>{d.ratio.toFixed(2)}:1</span>
                  </div>
                ))}
              </div>
              <p className="text-[11.5px] mt-3 leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{separation.note}</p>
            </Panel>

            <Panel title={tr("theme.startFrom")} eyebrow={tr("theme.startFromEyebrow")}>
              <div className="flex flex-wrap gap-2 mb-3.5">
                <Btn size="sm" variant="subtle" icon={RefreshCw} onClick={resetToBrand}>{tr("theme.brandDefault")}</Btn>
                <Btn size="sm" variant="subtle" icon={Palette} onClick={startFromPalette}>{tr("theme.activePalette")}</Btn>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.id} onClick={() => startFromPreset(p)} title={tWord(tr, `theme.preset.${p.id}.blurb`, p.blurb)}
                    className="text-left rounded-lg overflow-hidden"
                    style={{ border: `1px solid ${t.borderSoft}` }}
                  >
                    <ThemeSwatchStrip tokens={p.tokens} height={30} rounded="rounded-none" />
                    <div className="px-2 py-1.5">
                      <div className="text-[11.5px] font-medium truncate" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{p.name}</div>
                      <div className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{p.mode === "dark" ? tr("settings.themeDark") : tr("settings.themeLight")}</div>
                    </div>
                  </button>
                ))}
              </div>
            </Panel>
          </div>

          <div className="space-y-5 min-w-0">
            <Panel title={tr("theme.saveTitle")} action={editingId ? <Pill tone="accent">{tr("theme.editingSaved")}</Pill> : <Pill>{tr("theme.newTheme")}</Pill>}>
              <div className="flex items-center gap-2 mb-3">
                <SegButton options={[{ id: "dark", label: tr("settings.themeDark") }, { id: "light", label: tr("settings.themeLight") }]} value={mode} onChange={onSetMode} />
                <div className="flex-1" />
                <Btn size="sm" variant="ghost" icon={RefreshCw} onClick={resetToBrand} disabled={!override}>{tr("common.reset")}</Btn>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={name} onChange={(e) => setName(e.target.value)}
                  placeholder={tr("theme.namePlaceholder")}
                  onKeyDown={(e) => e.key === "Enter" && saveCurrent()}
                  className="flex-1 px-3 py-2 rounded-lg text-[13px] outline-none"
                  style={{ background: t.surface2, border: `1px solid ${t.borderSoft}`, color: t.textPrimary, fontFamily: FONT_BODY }}
                />
                <Btn variant="primary" icon={Save} onClick={saveCurrent} disabled={!name.trim()}>{editingId ? tr("theme.update") : tr("common.save")}</Btn>
              </div>
              {editingId && (
                <div className="flex items-center gap-2 mt-2.5">
                  <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr("theme.overwriteNote")}</span>
                  <Btn size="sm" variant="ghost" onClick={() => { setEditingId(null); setName(""); }}>{tr("theme.saveAsNew")}</Btn>
                </div>
              )}
            </Panel>

            <Panel title={tr("theme.tokens")} eyebrow={tr("theme.tokensEyebrow")} noPad>
              <div className="p-4 space-y-5 max-h-[560px] overflow-y-auto">
                {THEME_TOKEN_GROUPS.map((group) => (
                  <div key={group.id}>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-0.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tWord(tr, `theme.tokenGroup.${group.id}.label`, group.label)}</div>
                    <p className="text-[11px] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tWord(tr, `theme.tokenGroup.${group.id}.hint`, group.hint)}</p>
                    <div className="space-y-2">
                      {group.tokens.map((token) => (
                        <div key={token.key} className="flex items-center gap-2.5" title={tWord(tr, `theme.token.${token.key}.hint`, token.hint)}>
                          <AdvancedColorPicker
                            value={working[token.key]}
                            swatches={colors.map((c) => c.hex)}
                            size={30} rounded="rounded-lg"
                            title={tWord(tr, `theme.token.${token.key}.hint`, token.hint)}
                            onChange={(hex) => setToken(token.key, hex)}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-[12px]" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{tWord(tr, `theme.token.${token.key}.label`, token.label)}</div>
                            <div className="text-[10.5px] truncate" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{working[token.key]}</div>
                          </div>
                          <span className="text-[10px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{token.key}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
/* ============================== tab: color explorer ==============================

   A pure drill-down, and deliberately a deep one. The screen never shows you
   every color at once. Each step shows a set of headers, you choose one, and
   the next step is narrower than the last, until the final step is actual
   colors you can pick.

     {tr("theme.explorerDiagram")}

   Warm / Cool / Earth, then red / orange / green, then vivid / deep / soft,
   then the named shades. Three headers deep before a single swatch appears,
   which is the whole point: the answer gets smaller, not longer.
   ============================================================================== */

function ColorExplorerTab({ dispatch, setInspectedHex, pushToast, colors }) {
  const t = useT();
  const { tr } = useI18n();
  const [path, setPath] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const [lastPicked, setLastPicked] = useState(null);

  const node = path.length ? findNode(path[path.length - 1]) : null;
  const chain = useMemo(() => path.map((id) => findNode(id)).filter(Boolean), [path]);
  // The step we are standing on: either a set of headers to choose between, or
  // a set of colors to pick from.
  const level = node ? (node.children || []) : COLOR_ROOT;
  const isColorLevel = level.length > 0 && level.every((c) => !c.children || c.children.length === 0);
  const depth = chain.length;

  const underHere = useMemo(() => (node ? collectLeavesUnique(node) : COLLECT_ALL()), [node]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const pool = node ? collectLeavesUnique(node) : COLLECT_ALL();
    return pool.filter((c) => c.name.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q)).slice(0, 120);
  }, [query, node]);

  const open = (id) => { setPath((p) => [...p, id]); setShowAll(false); setQuery(""); };
  const go = (depth) => { setPath((p) => p.slice(0, depth)); setShowAll(false); setQuery(""); };

  const pick = (hex, name) => {
    setInspectedHex(hex);
    setLastPicked({ hex, name });
    pushToast(tr("explorer.sentToInspector", { name: name || hex }), "check");
  };

  const toPalette = (hex, name) => {
    dispatch({ type: "ADD", hex });
    pushToast(tr("explorer.addedToPalette", { name: name || hex }), "check");
  };

  const total = totalColorCount();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("nav.explorer")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("explorer.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("explorer.intro", { total })}
        </p>
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
        <Search size={14} style={{ color: t.textTertiary }} />
        <input
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={tr("explorer.searchPlaceholder")}
          className="flex-1 bg-transparent outline-none text-[13px]"
          style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
        />
        {query && <IconBtn icon={X} title={tr("common.clear")} size={22} onClick={() => setQuery("")} />}
      </div>

      {/* Where you are, and every step back up. */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <CrumbButton label={tr("explorer.allColors")} active={!node} onSelect={() => go(0)} />
        {chain.map((b, i) => (
          <span key={b.id} className="flex items-center gap-1.5">
            <ChevronRight size={12} style={{ color: t.textTertiary }} />
            <CrumbButton label={tr(`families.name.${b.name}`)} hex={b.hex} active={i === chain.length - 1} onSelect={() => go(i + 1)} />
          </span>
        ))}
      </div>

      {searchResults ? (
        <Panel title={tr(searchResults.length === 1 ? "explorer.matchOne" : "explorer.matches", { n: searchResults.length })} eyebrow={tr("explorer.lookingInside", { scope: node ? tr(`families.name.${node.name}`) : tr("explorer.everyColor") })}>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {searchResults.map((c) => (
              <ExplorerSwatch key={c.id} node={c} onPick={pick} onAdd={toPalette} colors={colors} />
            ))}
          </div>
          {searchResults.length === 0 && <EmptyState icon={Search} title={tr("explorer.noMatch")} body={tr("explorer.noMatchBody", { query })} />}
        </Panel>
      ) : (
        <>
          {node && (
            <div className="rounded-2xl p-4 flex items-center gap-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="w-16 h-16 rounded-2xl shrink-0" style={{ background: node.hex, border: `1px solid ${t.borderSoft}` }} />
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`families.name.${node.name}`)}</div>
                <p className="text-[12px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{node.note ? tr(`families.note.${node.note}`) : ""}</p>
              </div>
              <div className="text-right shrink-0 space-y-1.5">
                <div className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  {tr("explorer.colorsUnderHere", { n: underHere.length })}
                </div>
                {!isColorLevel && (
                  <Btn size="sm" variant={showAll ? "primary" : "subtle"} icon={Layers3} onClick={() => setShowAll((v) => !v)}>
                    {showAll ? tr("explorer.backToHeaders") : tr("explorer.skipToAll")}
                  </Btn>
                )}
              </div>
            </div>
          )}

          {!node && (
            <Panel
              title={tr("explorer.whichWorld")}
              eyebrow={tr("explorer.step1", { total })}
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {level.map((child) => (
                  <ExplorerHeaderCard key={child.id} node={child} onOpen={() => open(child.id)} />
                ))}
              </div>
            </Panel>
          )}

          {node && !showAll && !isColorLevel && (
            <Panel
              title={tr("explorer.stepN", { step: depth + 1 })}
              eyebrow={tr(level.length === 1 ? "explorer.headingEyebrow" : "explorer.headingsEyebrow", { n: level.length, under: underHere.length })}
            >
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {level.map((child) => (
                  <ExplorerHeaderCard key={child.id} node={child} onOpen={() => open(child.id)} />
                ))}
              </div>
            </Panel>
          )}

          {(showAll && node) || (node && isColorLevel) ? (
            <Panel
              title={isColorLevel ? tr("explorer.shadesOf", { name: tr(`families.name.${node.name}`) }) : tr("explorer.everyColorUnder", { name: tr(`families.name.${node.name}`) })}
              eyebrow={isColorLevel ? tr("explorer.namedShades", { n: level.length }) : tr("explorer.flattened", { n: underHere.length })}
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {(isColorLevel ? level : underHere).map((c) => (
                  <ExplorerSwatch key={c.id} node={c} onPick={pick} onAdd={toPalette} colors={colors} />
                ))}
              </div>
            </Panel>
          ) : null}

          {lastPicked && (
            <Panel title={tr("explorer.justPicked")} eyebrow={tr("explorer.closestName")}>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl shrink-0" style={{ background: lastPicked.hex, border: `1px solid ${t.borderSoft}` }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium mb-1.5" style={{ color: t.textPrimary, fontFamily: FONT_MONO }}>{lastPicked.hex}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {nearestNamedColors(lastPicked.hex, 4).map((n, i) => (
                      <span key={i} className="flex items-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                        <span className="w-3 h-3 rounded" style={{ background: n.hex }} />
                        <span className="text-[10.5px]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{n.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <Btn size="sm" variant="subtle" icon={Copy} onClick={() => { copyToClipboard(lastPicked.hex); pushToast(tr("toast.hexCopied"), "check"); }}>{tr("common.copy")}</Btn>
                  <Btn size="sm" variant="primary" icon={Plus} onClick={() => toPalette(lastPicked.hex, lastPicked.name)}>{tr("explorer.addToPalette")}</Btn>
                </div>
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

/** One step back up the tree. */
function CrumbButton({ label, hex = null, active, onSelect }) {
  const t = useT();
  return (
    <button
      onClick={onSelect}
      className="px-2.5 py-1.5 rounded-lg text-[12px] flex items-center gap-2"
      style={{
        background: active ? t.surface2 : "transparent",
        color: active ? t.textPrimary : t.accent,
        border: `1px solid ${active ? t.borderSoft : "transparent"}`,
        fontFamily: FONT_BODY,
      }}
    >
      {hex && <span className="w-3.5 h-3.5 rounded-full" style={{ background: hex, border: `1px solid ${t.borderSoft}` }} />}
      {label}
    </button>
  );
}

/**
 * A step in the tree. It shows the colors inside it so you are never choosing
 * blind, but the whole card is one action: go deeper.
 */
function ExplorerHeaderCard({ node, onOpen }) {
  const t = useT();
  const { tr } = useI18n();
  const leaves = collectLeavesUnique(node);
  const samples = leaves.slice(0, 18);
  const hasBranches = !!(node.children && node.children.length && node.children[0].children && node.children[0].children.length);
  return (
    <button
      onClick={onOpen}
      className="text-left rounded-2xl overflow-hidden transition-transform hover:-translate-y-0.5"
      style={{ background: t.surface, border: `1px solid ${t.border}`, fontFamily: FONT_BODY }}
    >
      <div className="h-20 flex">
        {samples.map((s, i) => (
          <span key={i} className="flex-1" style={{ background: s.hex }} />
        ))}
      </div>
      <div className="p-3.5" style={{ borderTop: `1px solid ${t.borderSoft}` }}>
        <div className="flex items-center gap-2 mb-1.5">
          <span className="w-4 h-4 rounded-full shrink-0" style={{ background: node.hex, border: `1px solid ${t.borderSoft}` }} />
          <span className="text-[13.5px] font-semibold flex-1 truncate" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`families.name.${node.name}`)}</span>
          <span className="text-[10.5px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("explorer.colorCount", { n: leaves.length })}</span>
        </div>
        <p className="text-[11.5px] leading-relaxed mb-2.5" style={{ color: t.textTertiary }}>{node.note ? tr(`families.note.${node.note}`) : ""}</p>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: t.accent }}>
          {hasBranches ? tr("explorer.narrowDown") : tr("explorer.seeColors")}
          <ChevronRight size={12} />
        </span>
      </div>
    </button>
  );
}

/** Every named color in the tree, resolved once. */
function COLLECT_ALL() {
  return COLOR_ROOT.flatMap((w) => collectLeavesUnique(w));
}

function ExplorerSwatch({ node, onPick, onAdd, colors }) {
  const t = useT();
  const { tr } = useI18n();
  const name = tr(`families.name.${node.name}`);
  const inPalette = colors.some((c) => c.hex.toLowerCase() === node.hex.toLowerCase());
  return (
    <div className="rounded-xl overflow-hidden group" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
      <button
        onClick={() => onPick(node.hex, name)}
        className="w-full h-16 block relative"
        style={{ background: node.hex }}
        title={`${name} ${node.hex}`}
      >
        <span className="absolute inset-x-0 bottom-0 px-1.5 py-1 text-left text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: "rgba(0,0,0,0.45)", color: "#fff", fontFamily: FONT_MONO }}>
          {node.hex}
        </span>
      </button>
      <div className="px-2 py-1.5 flex items-center gap-1">
        <span className="text-[10.5px] flex-1 truncate" style={{ color: t.textSecondary, fontFamily: FONT_BODY }} title={name}>{name}</span>
        <button
          onClick={() => onAdd(node.hex, name)}
          title={inPalette ? tr("explorer.alreadyInPalette") : tr("explorer.addToActivePalette")}
          className="p-1 rounded"
          style={{ background: inPalette ? t.surface2 : "transparent" }}
        >
          <Plus size={11} style={{ color: inPalette ? t.textTertiary : t.accent }} />
        </button>
      </div>
    </div>
  );
}
/* ============================== learning academy ============================== */

const LEVEL_META = {
  starter: { label: "academy.level.starter.label", tone: "default", blurb: "academy.level.starter.blurb" },
  working: { label: "academy.level.working.label", tone: "accent", blurb: "academy.level.working.blurb" },
  deep: { label: "academy.level.deep.label", tone: "warning", blurb: "academy.level.deep.blurb" },
};

/** The full lesson, opened as its own window so it can be read properly. */
function localizeLesson(tr, lesson) {
  const L = (k) => tr(k);
  const id = lesson.id;
  return {
    ...lesson,
    title: L(`lesson.${id}.title`),
    summary: L(`lesson.${id}.summary`),
    sections: lesson.sections.map((section, i) => ({
      ...section,
      heading: L(`lesson.${id}.section.${i}.heading`),
      body: section.body.map((para, j) => L(`lesson.${id}.section.${i}.body.${j}`)),
      bullets: section.bullets
        ? section.bullets.map((b, j) => L(`lesson.${id}.section.${i}.bullets.${j}`))
        : section.bullets,
      example: section.example
        ? {
            ...section.example,
            label: L(`lesson.${id}.section.${i}.example.label`),
            note: section.example.note ? L(`lesson.${id}.section.${i}.example.note`) : section.example.note,
          }
        : section.example,
    })),
    keyPoints: lesson.keyPoints.map((k, i) => L(`lesson.${id}.keypoint.${i}`)),
    practice: lesson.practice
      ? {
          title: L(`lesson.${id}.practice.title`),
          steps: lesson.practice.steps.map((step, i) => L(`lesson.${id}.practice.step.${i}`)),
        }
      : lesson.practice,
    related: lesson.related ? { ...lesson.related, label: L(`lesson.${id}.related.label`) } : lesson.related,
  };
}

function LessonModal({ lesson: rawLesson, onClose, onGoTo }) {
  const t = useT();
  const { tr } = useI18n();
  const lesson = localizeLesson(tr, rawLesson);
  const meta = LEVEL_META[lesson.level] || LEVEL_META.starter;
  const track = LESSON_TRACKS.find((x) => x.id === lesson.track);

  return (
    <ModalShell onClose={onClose} width={780} align="top">
      <div className="max-h-[76vh] overflow-y-auto">
        <div className="sticky top-0 z-10 px-6 pt-5 pb-4" style={{ background: t.surface, borderBottom: `1px solid ${t.borderSoft}` }}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Pill tone={meta.tone}>{tr(meta.label)}</Pill>
                <span className="text-[11px]" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{track ? tr(`track.${track.id}.label`) : ""}</span>
                <span className="text-[11px] flex items-center gap-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                  <Clock3 size={11} /> {tr("academy.minutes", { n: lesson.minutes })}
                </span>
              </div>
              <h2 className="text-[19px] font-semibold leading-snug" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{lesson.title}</h2>
            </div>
            <IconBtn icon={X} title={tr("common.close")} size={30} onClick={onClose} />
          </div>
        </div>

        <div className="px-6 py-5">
          <p className="text-[13.5px] leading-relaxed mb-6 pb-5" style={{ color: t.textSecondary, fontFamily: FONT_BODY, borderBottom: `1px solid ${t.borderSoft}` }}>
            {lesson.summary}
          </p>

          <div className="space-y-7">
            {lesson.sections.map((section, si) => (
              <div key={si}>
                <h3 className="text-[15px] font-semibold mb-2.5 flex items-center gap-2" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>
                  <span className="text-[11px] w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: t.surface2, color: t.textTertiary, fontFamily: FONT_MONO }}>{si + 1}</span>
                  {section.heading}
                </h3>
                <div className="space-y-3 pl-7">
                  {section.body.map((para, pi) => (
                    <p key={pi} className="text-[13px] leading-[1.7]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{para}</p>
                  ))}
                  {section.bullets && (
                    <ul className="space-y-2">
                      {section.bullets.map((b, bi) => (
                        <li key={bi} className="flex gap-2.5 text-[13px] leading-[1.65]" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                          <span className="mt-[7px] w-1.5 h-1.5 rounded-full shrink-0" style={{ background: t.accent }} />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {section.example && (
                    <div className="rounded-xl p-3.5" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
                      <div className="text-[11px] font-semibold uppercase tracking-wide mb-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("academy.example")}</div>
                      {section.example.colors && (
                        <div className="flex rounded-lg overflow-hidden mb-2.5" style={{ border: `1px solid ${t.borderSoft}` }}>
                          {section.example.colors.map((hex, hi) => (
                            <div key={hi} className="flex-1 h-12" style={{ background: hex }} title={hex} />
                          ))}
                        </div>
                      )}
                      <div className="text-[12.5px] font-medium mb-0.5" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>{section.example.label}</div>
                      {section.example.note && (
                        <div className="text-[12px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{section.example.note}</div>
                      )}
                      {section.example.colors && (
                        <div className="text-[10.5px] mt-2" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{section.example.colors.join("   ")}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-xl p-4" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2.5 flex items-center gap-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
              <Lightbulb size={12} /> {tr("academy.keyPoints")}
            </div>
            <ul className="space-y-2">
              {lesson.keyPoints.map((k, ki) => (
                <li key={ki} className="flex gap-2.5 text-[12.5px] leading-relaxed" style={{ color: t.textPrimary, fontFamily: FONT_BODY }}>
                  <Check size={14} style={{ color: t.accent, flexShrink: 0, marginTop: 2 }} />
                  <span>{k}</span>
                </li>
              ))}
            </ul>
          </div>

          {lesson.practice && (
            <div className="mt-4 rounded-xl p-4" style={{ background: `${t.accent}12`, border: `1px solid ${t.accent}44` }}>
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2 flex items-center gap-1.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                <Wand2 size={12} /> {tr("academy.tryIt")}
              </div>
              <div className="text-[13.5px] font-semibold mb-2.5" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{lesson.practice.title}</div>
              <ol className="space-y-2 mb-3.5">
                {lesson.practice.steps.map((s, si) => (
                  <li key={si} className="flex gap-2.5 text-[12.5px] leading-relaxed" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>
                    <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[9.5px]" style={{ background: t.accent, color: t.onAccent, fontFamily: FONT_MONO }}>{si + 1}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              {lesson.related && (
                <Btn variant="primary" icon={ArrowRight} onClick={() => { onGoTo(lesson.related.tab); onClose(); }}>{lesson.related.label}</Btn>
              )}
            </div>
          )}

          <div className="flex justify-end mt-5">
            <Btn variant="ghost" onClick={onClose}>{tr("common.done")}</Btn>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/** A glossary term, opened in its own window. */
function TermModal({ entry, onClose }) {
  const t = useT();
  const { tr } = useI18n();
  return (
    <ModalShell onClose={onClose} width={520} align="center">
      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(`glossary.category.${entry.category}`)}</div>
            <h3 className="text-[17px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{entry.term}</h3>
          </div>
          <IconBtn icon={X} title={tr("common.close")} size={28} onClick={onClose} />
        </div>
        <p className="text-[13.5px] leading-relaxed mb-3" style={{ color: t.textSecondary, fontFamily: FONT_BODY }}>{tr(`glossary.term.${entry.term}.def`)}</p>
        {entry.detail && (
          <p className="text-[13px] leading-[1.7]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`glossary.term.${entry.term}.detail`)}</p>
        )}
        <div className="flex justify-end mt-4">
          <Btn variant="ghost" onClick={onClose}>{tr("common.close")}</Btn>
        </div>
      </div>
    </ModalShell>
  );
}

function LearningTab({ setActiveTab }) {
  const t = useT();
  const { tr } = useI18n();
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("all");
  const [openLesson, setOpenLesson] = useState(null);
  const [openTerm, setOpenTerm] = useState(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  const q = query.trim().toLowerCase();

  const filteredLessons = LESSONS.filter((l) => {
    const inTrack = track === "all" || l.track === track;
    if (!inTrack) return false;
    if (!q) return true;
    return (
      l.title.toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q) ||
      l.sections.some((s) => s.heading.toLowerCase().includes(q) || s.body.some((b) => b.toLowerCase().includes(q)))
    );
  });

  const filteredGlossary = GLOSSARY.filter((g) =>
    !q || g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q) || (g.detail || "").toLowerCase().includes(q)
  );

  const categories = [...new Set(GLOSSARY.map((g) => g.category))];
  const totalMinutes = LESSONS.reduce((sum, l) => sum + l.minutes, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr("nav.learning")}</div>
        <h1 className="text-[22px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr("academy.title")}</h1>
        <p className="text-[12.5px] mt-1 max-w-2xl" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>
          {tr("academy.intro", { lessons: LESSONS.length, glossary: GLOSSARY.length, hours: Math.round(totalMinutes / 60) })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl flex-1 min-w-[240px]" style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}>
          <Search size={14} style={{ color: t.textTertiary }} />
          <input
            value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("academy.searchPlaceholder")}
            className="flex-1 bg-transparent outline-none text-[13px]"
            style={{ color: t.textPrimary, fontFamily: FONT_BODY }}
          />
        </div>
        <Btn
          variant={glossaryOpen ? "primary" : "subtle"}
          icon={BookMarked}
          onClick={() => setGlossaryOpen((v) => !v)}
        >
          {tr("academy.glossaryCount", { n: filteredGlossary.length })}
        </Btn>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setTrack("all")}
          className="px-3 py-1.5 rounded-lg text-[12px]"
          style={{ background: track === "all" ? t.accent : t.surface2, color: track === "all" ? t.onAccent : t.textSecondary, border: `1px solid ${track === "all" ? t.accent : t.borderSoft}`, fontFamily: FONT_BODY }}
        >
          {tr("academy.allLessons")}
        </button>
        {LESSON_TRACKS.map((tk) => {
          const count = LESSONS.filter((l) => l.track === tk.id).length;
          return (
            <button
              key={tk.id} onClick={() => setTrack(tk.id)} title={tr(`track.${tk.id}.blurb`)}
              className="px-3 py-1.5 rounded-lg text-[12px]"
              style={{ background: track === tk.id ? t.accent : t.surface2, color: track === tk.id ? t.onAccent : t.textSecondary, border: `1px solid ${track === tk.id ? t.accent : t.borderSoft}`, fontFamily: FONT_BODY }}
            >
              {tr(`track.${tk.id}.label`)} <span style={{ opacity: 0.7 }}>{count}</span>
            </button>
          );
        })}
      </div>

      {LESSON_TRACKS.filter((tk) => track === "all" || tk.id === track).map((tk) => {
        const lessons = filteredLessons.filter((l) => l.track === tk.id);
        if (lessons.length === 0) return null;
        return (
          <div key={tk.id}>
            <div className="flex items-baseline gap-2.5 mb-3">
              <h2 className="text-[15px] font-semibold" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{tr(`track.${tk.id}.label`)}</h2>
              <span className="text-[11.5px]" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`track.${tk.id}.blurb`)}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lessons.map((lesson) => {
                const meta = LEVEL_META[lesson.level] || LEVEL_META.starter;
                const loc = localizeLesson(tr, lesson);
                return (
                  <button
                    key={lesson.id}
                    onClick={() => setOpenLesson(lesson)}
                    className="text-left rounded-2xl p-4 flex flex-col h-full transition-transform"
                    style={{ background: t.surface, border: `1px solid ${t.border}` }}
                  >
                    <div className="flex items-center gap-2 mb-2.5">
                      <Pill tone={meta.tone}>{tr(meta.label)}</Pill>
                      <span className="text-[10.5px] flex items-center gap-1" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>
                        <Clock3 size={10} /> {tr("academy.minutes", { n: lesson.minutes })}
                      </span>
                    </div>
                    <div className="text-[13.5px] font-semibold mb-1.5 leading-snug" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{loc.title}</div>
                    <p className="text-[12px] leading-relaxed mb-3 flex-1" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{loc.summary}</p>
                    <div className="flex items-center gap-1.5 text-[11.5px]" style={{ color: t.accent, fontFamily: FONT_BODY }}>
                      {tr("academy.openLesson")} <ChevronRight size={12} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {filteredLessons.length === 0 && (
        <EmptyState icon={Search} title={tr("academy.noLessons")} body={tr("academy.noLessonsBody", { query })} />
      )}

      {glossaryOpen && (
        <Panel title={tr("academy.glossaryCount", { n: filteredGlossary.length })} eyebrow={tr("academy.glossaryEyebrow")}>
          {categories.map((cat) => {
            const terms = filteredGlossary.filter((g) => g.category === cat);
            if (terms.length === 0) return null;
            return (
              <div key={cat} className="mb-5 last:mb-0">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] mb-2.5" style={{ color: t.textTertiary, fontFamily: FONT_MONO }}>{tr(`glossary.category.${cat}`)}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {terms.map((g) => (
                    <button
                      key={g.term}
                      onClick={() => setOpenTerm(g)}
                      className="text-left p-3 rounded-xl"
                      style={{ background: t.surface2, border: `1px solid ${t.borderSoft}` }}
                    >
                      <div className="text-[12.5px] font-semibold mb-1" style={{ color: t.textPrimary, fontFamily: FONT_DISPLAY }}>{g.term}</div>
                      <p className="text-[11.5px] leading-relaxed" style={{ color: t.textTertiary, fontFamily: FONT_BODY }}>{tr(`glossary.term.${g.term}.def`)}</p>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {filteredGlossary.length === 0 && (
            <EmptyState icon={Search} title={tr("academy.noTerms")} body={tr("academy.noTermsBody", { query })} />
          )}
        </Panel>
      )}

      {openLesson && <LessonModal lesson={openLesson} onClose={() => setOpenLesson(null)} onGoTo={setActiveTab} />}
      {openTerm && <TermModal entry={openTerm} onClose={() => setOpenTerm(null)} />}
    </div>
  );
}
/* ============================== root app ============================== */
function LicenseScreen({ onActivated }) {
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dict = {
    en: {
      title: "Verynie",
      body: "This copy is not licensed yet. Select your license file to unlock the app.",
      pick: "Select license file",
      checking: "Checking...",
      langs: "Language",
    },
    de: {
      title: "Verynie",
      body: "Diese Kopie ist noch nicht lizenziert. Wählen Sie Ihre Lizenzdatei, um die App freizuschalten.",
      pick: "Lizenzdatei auswählen",
      checking: "Prüfen...",
      langs: "Sprache",
    },
    fa: {
      title: "ورنی",
      body: "این نسخه هنوز مجوز ندارد. برای باز کردن قفل برنامه، فایل مجوز را انتخاب کنید.",
      pick: "انتخاب فایل مجوز",
      checking: "در حال بررسی...",
      langs: "زبان",
    },
  };
  const t = dict[lang];
  const switchLang = (next) => {
    setLang(next);
    try { document.documentElement.lang = next; document.documentElement.dir = next === "fa" ? "rtl" : "ltr"; } catch (e) {}
    try { window.storage && window.storage.set("prefs:language", next, false); } catch (e) {}
  };
  useEffect(() => {
    try { document.documentElement.lang = lang; document.documentElement.dir = lang === "fa" ? "rtl" : "ltr"; } catch (e) {}
  }, [lang]);
  const pick = async () => {
    setBusy(true);
    setError("");
    try {
      const selected = await open({ filters: [{ name: "License", extensions: ["json", "lic"] }] });
      if (!selected) { setBusy(false); return; }
      const path = Array.isArray(selected) ? selected[0] : selected;
      await activateLicense(path);
      onActivated();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="h-screen w-full flex items-center justify-center" style={{ background: "#0b0d12", color: "#e8eaf0", fontFamily: "system-ui, sans-serif", direction: lang === "fa" ? "rtl" : "ltr" }}>
      <div className="max-w-md w-full p-6 rounded-xl" style={{ background: "#151823", border: "1px solid #2a2f3d" }}>
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-semibold">{t.title}</h1>
          <div className="flex gap-1">
           <button onClick={() => switchLang("en")} style={{ opacity: lang === "en" ? 1 : 0.5, background: "transparent", border: "none", color: "#e8eaf0", cursor: "pointer" }}>EN</button>
           <button onClick={() => switchLang("de")} style={{ opacity: lang === "de" ? 1 : 0.5, background: "transparent", border: "none", color: "#e8eaf0", cursor: "pointer" }}>DE</button>
           <button onClick={() => switchLang("fa")} style={{ opacity: lang === "fa" ? 1 : 0.5, background: "transparent", border: "none", color: "#e8eaf0", cursor: "pointer" }}>FA</button>
          </div>
        </div>
        <p className="text-sm mb-4" style={{ color: "#a0a6b5" }}>{t.body}</p>
        <button onClick={pick} disabled={busy} className="px-4 py-2 rounded-lg" style={{ background: "#4f7cff", color: "white", border: "none", cursor: "pointer" }}>
          {busy ? t.checking : t.pick}
        </button>
        {error && <p className="text-sm mt-3" style={{ color: "#ff6b6b" }}>{error}</p>}
      </div>
    </div>
  );
}

function VerynieApp() {
  const [theme, setTheme] = useState("dark");
  const [lang, setLang] = useState<Lang>("en");
  const [licenseChecked, setLicenseChecked] = useState(false);
  const [licensed, setLicensed] = useState(true);
  useEffect(() => {
    if (!isTauri()) { setLicenseChecked(true); return; }
    getLicenseStatus().then((s) => { setLicensed(s.licensed); setLicenseChecked(true); }).catch(() => setLicenseChecked(true));
  }, []);
  const [dockOpen, setDockOpen] = useState(() => (typeof window !== "undefined" ? window.innerWidth > 1180 : true));
  const [dockWidth, setDockWidth] = useState(300);
  const [isNarrow, setIsNarrow] = useState(false);
  const [railAutoCompact, setRailAutoCompact] = useState(false);
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      setIsNarrow(w < 860);
      setRailAutoCompact(w < 1040);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  useEffect(() => { if (isNarrow) setDockOpen(false); }, [isNarrow]);

  const [sidebarCompact, setSidebarCompact] = useState(false);
  const [collapsedNavGroups, setCollapsedNavGroups] = useState({});
  useEffect(() => {
    if (!window.storage) return;
    window.storage.get("prefs:sidebarCompact", false).then((r) => { if (r?.value === "true") setSidebarCompact(true); }).catch(() => {});
    window.storage.get("prefs:collapsedNavGroups", false).then((r) => {
      if (!r?.value) return;
      try { setCollapsedNavGroups(JSON.parse(r.value)); } catch (e) {}
    }).catch(() => {});
    window.storage.get("prefs:language", false).then((r) => {
      if (r?.value === "de" || r?.value === "fa") setLang(r.value);
    }).catch(() => {});
  }, []);
  const setLanguage = (next: Lang) => {
    setLang(next);
    window.storage && window.storage.set("prefs:language", next, false);
  };
  // Right-to-left layout for Persian, plus the matching document language.
  useEffect(() => {
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
  }, [lang]);
  const toggleSidebarCompact = () => {
    setSidebarCompact((prev) => {
      const next = !prev;
      window.storage && window.storage.set("prefs:sidebarCompact", next ? "true" : "false", false);
      return next;
    });
  };
  const toggleNavGroup = (id) => {
    setCollapsedNavGroups((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      window.storage && window.storage.set("prefs:collapsedNavGroups", JSON.stringify(next), false);
      return next;
    });
  };
  // Wide window -> icon + text rail; not enough width -> icons only (manual
  // collapse is still honored on top of the automatic threshold).
  const effectiveSidebarCompact = sidebarCompact || railAutoCompact;

  const [showWelcome, setShowWelcome] = useState(false);
  useEffect(() => {
    if (!window.storage) return;
    window.storage.get("prefs:hasSeenWelcome", false).then((r) => {
      if (!r) setShowWelcome(true); // never set before -> first launch
    }).catch(() => {});
  }, []);
  const dismissWelcome = () => {
    setShowWelcome(false);
    window.storage && window.storage.set("prefs:hasSeenWelcome", "true", false);
  };

  const [confirmState, setConfirmState] = useState(null);
  const requestConfirm = (opts) => setConfirmState(opts);
  const closeConfirm = () => setConfirmState(null);

  const [floatingPanels, setFloatingPanels] = useState([]);
  const zCounter = useRef(100);
  useEffect(() => { if (isNarrow) setFloatingPanels([]); }, [isNarrow]);

  const onSpawnPanel = useCallback((kind) => {
    zCounter.current += 1;
    setFloatingPanels((prev) => {
      const offset = (prev.length % 6) * 26;
      return [...prev, {
        id: uid(), kind,
        x: clamp(120 + offset, 0, Math.max(0, (typeof window !== "undefined" ? window.innerWidth : 1200) - 320)),
        y: 90 + offset, width: 300, height: 320, zIndex: zCounter.current,
        data: kind === "notes" ? "" : null,
      }];
    });
  }, []);
  const onClosePanel = useCallback((id) => setFloatingPanels((prev) => prev.filter((p) => p.id !== id)), []);
  const onMovePanel = useCallback((id, x, y) => setFloatingPanels((prev) => prev.map((p) => (p.id === id ? { ...p, x, y } : p))), []);
  const onResizePanel = useCallback((id, width, height) => setFloatingPanels((prev) => prev.map((p) => (p.id === id ? { ...p, width, height } : p))), []);
  const onFocusPanel = useCallback((id) => {
    zCounter.current += 1;
    const z = zCounter.current;
    setFloatingPanels((prev) => prev.map((p) => (p.id === id ? { ...p, zIndex: z } : p)));
  }, []);
  const onUpdatePanelData = useCallback((id, data) => setFloatingPanels((prev) => prev.map((p) => (p.id === id ? { ...p, data } : p))), []);
  const [customOverride, setCustomOverride] = useState(null);
  const [savedThemes, setSavedThemes] = useState([]);
  const [assets, setAssets] = useState([]);
  const [pendingExtractImage, setPendingExtractImage] = useState(null);
  const t = customOverride ? { ...THEMES[theme], ...customOverride } : THEMES[theme];

  // The tray icon mirrors the applied theme: the transparent logo mask filled
  // with the accent color, redrawn on every theme change.
  useEffect(() => {
    updateTrayIcon(t.accent);
  }, [t.accent]);

  const i18n = useMemo<I18n>(
    () => ({ lang, tr: (k, v) => translate(lang, k, v), tList: (k) => translateList(lang, k) }),
    [lang]
  );
  const tr = i18n.tr;

  const onApplyBuiltin = useCallback((th: { name: string; mode: "dark" | "light"; tokens: ThemeTokens }) => {
    setTheme(th.mode);
    setCustomOverride({ ...th.tokens });
    pushToast(tr("settings.themeApplied", { name: th.name }), "check");
  }, []);
  const [paletteState, dispatch] = useReducer(paletteReducer, initialPaletteState);
  const [activeTab, setActiveTab] = useState("overview");
  const [harmonyType, setHarmonyType] = useState("complementary");
  const [inspectedHex, setInspectedHex] = useState(DEFAULT_PALETTE[0].hex);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [savedPalettes, setSavedPalettes] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const pushToast = useCallback((message, icon) => {
    const id = uid();
    setToasts((prev) => [...prev, { id, message, icon }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 2600);
  }, []);

  const canUndo = paletteState.historyIndex > 0;
  const canRedo = paletteState.historyIndex < paletteState.history.length - 1;

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); setCmdOpen((o) => !o); return; }
      if (e.key === "Escape") { setCmdOpen(false); return; }
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); dispatch({ type: "UNDO" }); }
      else if (mod && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) { e.preventDefault(); dispatch({ type: "REDO" }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onSetMode = (m) => { setTheme(m); setCustomOverride(null); };
  const onSaveTheme = (name, payload) => setSavedThemes((prev) => [
    ...prev,
    { id: uid(), name, mode: payload.mode, tokens: { ...payload.tokens }, origin: "custom", createdAt: new Date().toISOString() },
  ]);
  const onUpdateTheme = (id, patch) => setSavedThemes((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const onLoadTheme = (id) => {
    const th = savedThemes.find((s) => s.id === id);
    if (!th) return;
    setTheme(th.mode);
    setCustomOverride({ ...th.tokens });
  };
  const onDuplicateTheme = (id) => {
    const th = savedThemes.find((s) => s.id === id);
    if (!th) return;
    setSavedThemes((prev) => [
      ...prev,
      { ...th, id: uid(), name: `${th.name} copy`, createdAt: new Date().toISOString() },
    ]);
    pushToast(tr("toast.themeDuplicated"), "check");
  };
  const onExportTheme = (th) => downloadTextFile(
    themeFileName(th.name || "theme"),
    JSON.stringify(buildThemeFile({ name: th.name, mode: th.mode, tokens: th.tokens }), null, 2),
    "application/json"
  );
  const onExportAllThemes = () => {
    const bundle = {
      verynieThemes: true,
      version: 2,
      exportedAt: new Date().toISOString(),
      themes: savedThemes.map((th) => ({ name: th.name, mode: th.mode, tokens: th.tokens })),
    };
    downloadTextFile("verynie-themes.json", JSON.stringify(bundle, null, 2), "application/json");
    pushToast(tr("toast.themesExported", { n: savedThemes.length }), "check");
  };
  const onImportTheme = (parsed) => {
    if (!parsed) { pushToast(tr("toast.badThemeFile"), "info"); return; }

    // Accepts a bundle exported by "Export all" as well as a single theme.
    const incoming = Array.isArray(parsed.themes) ? parsed.themes : [parsed];
    const added = [];
    incoming.forEach((entry) => {
      const clean = parseThemeFile(entry);
      if (!clean) return;
      added.push({
        id: uid(), name: clean.name, mode: clean.mode, tokens: clean.tokens,
        origin: clean.origin, createdAt: new Date().toISOString(),
      });
    });

    if (added.length === 0) { pushToast(tr("toast.themeNoColors"), "info"); return; }
    setSavedThemes((prev) => [...prev, ...added]);
    pushToast(added.length === 1 ? "Theme imported" : `${added.length} themes imported`, "check");
  };
  const deleteThemeNow = (id) => setSavedThemes((prev) => prev.filter((s) => s.id !== id));
  const onDeleteTheme = (id) => {
    const th = savedThemes.find((s) => s.id === id);
    requestConfirm({
      title: "Delete this theme?",
      body: `"${th?.name || "This theme"}" will be gone for good.`,
      confirmLabel: "Delete theme",
      onConfirm: () => deleteThemeNow(id),
    });
  };

  const onAddAssets = (files) => {
    files.forEach((file) => {
      if (!file || !file.type || !file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        setAssets((prev) => [...prev, { id: uid(), name: file.name.replace(/\.[^.]+$/, ""), dataUrl: e.target.result, tags: [] }]);
      };
      reader.readAsDataURL(file);
    });
  };
  const onRenameAsset = (id, name) => setAssets((prev) => prev.map((a) => (a.id === id ? { ...a, name } : a)));
  const onTagAsset = (id, tags) => setAssets((prev) => prev.map((a) => (a.id === id ? { ...a, tags } : a)));
  const deleteAssetNow = (id) => setAssets((prev) => prev.filter((a) => a.id !== id));
  const onDeleteAsset = (id) => {
    const a = assets.find((x) => x.id === id);
    requestConfirm({
      title: "Delete this asset?",
      body: `"${a?.name || "This image"}" will be removed from your library for good.`,
      confirmLabel: "Delete asset",
      onConfirm: () => deleteAssetNow(id),
    });
  };
  const onExtractAsset = (dataUrl) => { setPendingExtractImage(dataUrl); setActiveTab("extract"); };
  const onQuickAddLogo = async () => {
    // The asset library stores data URLs (full-resolution extraction and
    // downloads decode them), so fetch the canonical logo file and convert it
    // once instead of storing a plain path that downstream code can't read.
    try {
      const res = await fetch(APP_LOGO_SRC);
      const blob = await res.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target && e.target.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      setAssets((prev) => [...prev, { id: uid(), name: "Verynie logo", dataUrl, tags: ["logo", "brand"] }]);
      pushToast(tr("toast.assetAdded"), "check");
    } catch (e) {
      pushToast(tr("toast.logoFailed"), "info");
    }
  };

  const onSavePalette = (name) => setSavedPalettes((prev) => [...prev, { id: uid(), name, colors: paletteState.colors.map((c) => c.hex) }]);
  const onLoadPalette = (id) => { const sp = savedPalettes.find((s) => s.id === id); if (sp) dispatch({ type: "REPLACE_ALL", colors: sp.colors }); };
  const deletePaletteNow = (id) => setSavedPalettes((prev) => prev.filter((s) => s.id !== id));
  const onDeletePalette = (id) => {
    const sp = savedPalettes.find((s) => s.id === id);
    requestConfirm({
      title: "Delete this saved palette?",
      body: `"${sp?.name || "This palette"}" will be gone for good.`,
      confirmLabel: "Delete palette",
      onConfirm: () => deletePaletteNow(id),
    });
  };

  const [macros, setMacros] = useState([]);
  const [runningMacroId, setRunningMacroId] = useState(null);
  const paletteRef = useRef(paletteState);
  useEffect(() => { paletteRef.current = paletteState; }, [paletteState]);

  const onSaveMacro = (name, steps) => setMacros((prev) => [...prev, { id: uid(), name, steps }]);
  const deleteMacroNow = (id) => setMacros((prev) => prev.filter((m) => m.id !== id));
  const onDeleteMacro = (id) => {
    const m = macros.find((x) => x.id === id);
    requestConfirm({
      title: "Delete this macro?",
      body: `"${m?.name || "This macro"}" will be gone for good.`,
      confirmLabel: "Delete macro",
      onConfirm: () => deleteMacroNow(id),
    });
  };

  const [savedPlugins, setSavedPlugins] = useState([]);
  const onSavePlugin = (name, code) => setSavedPlugins((prev) => [...prev, { id: uid(), name, code, pinned: false }]);
  const deletePluginNow = (id) => setSavedPlugins((prev) => prev.filter((p) => p.id !== id));
  const onDeletePlugin = (id) => {
    const p = savedPlugins.find((x) => x.id === id);
    requestConfirm({
      title: "Delete this plugin?",
      body: `"${p?.name || "This plugin"}" will be gone for good${p?.pinned ? ", and unpinned from the sidebar" : ""}.`,
      confirmLabel: "Delete plugin",
      onConfirm: () => deletePluginNow(id),
    });
  };
  const onTogglePin = (id) => setSavedPlugins((prev) => prev.map((p) => (p.id === id ? { ...p, pinned: !p.pinned } : p)));
  const pinnedPlugins = savedPlugins.filter((p) => p.pinned);
  useEffect(() => {
    if (activeTab.startsWith("plugin:") && !pinnedPlugins.some((p) => `plugin:${p.id}` === activeTab)) {
      setActiveTab("overview");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, savedPlugins]);
  const navItemsWithPlugins = useMemo(
    () => [...NAV_ITEMS, ...pinnedPlugins.map((p) => ({ id: `plugin:${p.id}`, label: p.name, icon: Pin, desc: "Pinned plugin", group: "pinned" }))],
    [savedPlugins]
  );
  const onApplyPluginResult = (hexArray) => { dispatch({ type: "REPLACE_ALL", colors: hexArray }); pushToast(tr("plugins.applied"), "check"); };

  /* -------- persistent storage (real cross-session save, browser-scoped) -------- */
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);
  const [syncStatus, setSyncStatus] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (typeof window === "undefined" || !window.storage) {
        if (!cancelled) { setSyncStatus("unavailable"); setHasLoadedStorage(true); }
        return;
      }
      try {
        const res = await window.storage.get(STORAGE_KEY, false);
        if (!cancelled && res && res.value) {
          const data = JSON.parse(res.value);
          if (Array.isArray(data.palette) && data.palette.length >= 2) dispatch({ type: "REPLACE_ALL", colors: data.palette });
          if (data.theme === "dark" || data.theme === "light") setTheme(data.theme);
          if (data.customOverride && data.customOverride.primary) setCustomOverride(data.customOverride);
          if (Array.isArray(data.savedThemes)) {
            // Themes saved by an earlier build only carried a primary and an
            // accent. Anything in that shape gets expanded into a full token
            // set from the matching base theme so nothing is lost.
            setSavedThemes(data.savedThemes.map((th) => {
              if (th && th.tokens) return th;
              const thMode = th && th.mode === "light" ? "light" : "dark";
              return {
                id: (th && th.id) || uid(),
                name: (th && th.name) || "Imported theme",
                mode: thMode,
                tokens: themeFromBrand(thMode, th && th.primary, th && th.accent),
                origin: "custom",
              };
            }));
          }
          if (Array.isArray(data.savedPalettes)) setSavedPalettes(data.savedPalettes);
          if (Array.isArray(data.macros)) setMacros(data.macros);
          if (Array.isArray(data.savedPlugins)) setSavedPlugins(data.savedPlugins);
          if (Array.isArray(data.assets)) setAssets(data.assets);
          // Projects: SQLite-backed when running in Tauri (see the dedicated
          // load effect below). Tthis blob-based path only applies in the
          // browser-preview fallback (no Rust side available to query).
          if (!isTauri() && Array.isArray(data.projects)) setProjects(data.projects);
          if (typeof data.harmonyType === "string") setHarmonyType(data.harmonyType);
          if (typeof data.inspectedHex === "string" && isValidHex(data.inspectedHex)) setInspectedHex(data.inspectedHex);
          if (Array.isArray(data.floatingPanels)) {
            setFloatingPanels(data.floatingPanels);
            zCounter.current = Math.max(100, ...data.floatingPanels.map((p) => p.zIndex || 100));
          }
        }
        if (!cancelled) setSyncStatus("saved");
      } catch (e) {
        if (!cancelled) setSyncStatus("error");
      }
      if (!cancelled) setHasLoadedStorage(true);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Projects: durable SQLite store (src-tauri/src/commands/projects.rs), loaded
  // once on startup, separate from the generic window.storage blob above
  // because it's queried directly, not round-tripped through a JSON blob.
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    dbListProjects()
      .then((rows) => { if (!cancelled) setProjects(rows); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) return;
    if (typeof window === "undefined" || !window.storage) return;
    setSyncStatus("saving");
    const handle = setTimeout(async () => {
      try {
        const payload = {
          palette: paletteState.colors.map((c) => c.hex),
          theme, customOverride, savedThemes, savedPalettes, macros, savedPlugins, assets,
          harmonyType, inspectedHex, floatingPanels,
          // Projects is SQLite-owned in Tauri (see the CRUD handlers below);
          // only mirrored into this blob for the browser-preview fallback.
          ...(isTauri() ? {} : { projects }),
        };
        await window.storage.set(STORAGE_KEY, JSON.stringify(payload), false);
        setSyncStatus("saved");
      } catch (e) {
        setSyncStatus("error");
      }
    }, 800);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLoadedStorage, paletteState.colors, theme, customOverride, savedThemes, savedPalettes, macros, savedPlugins, assets, projects, harmonyType, inspectedHex, floatingPanels]);

  const resetWorkspaceNow = async () => {
    try { if (window.storage) await window.storage.delete(STORAGE_KEY, false); } catch (e) {}
    if (isTauri()) {
      try {
        await Promise.all(projects.map((p) => dbDeleteProject(p.id)));
      } catch (e) {}
    }
    setSavedThemes([]); setSavedPalettes([]); setMacros([]); setSavedPlugins([]); setAssets([]); setProjects([]);
    setCustomOverride(null); setTheme("dark"); setHarmonyType("complementary");
    dispatch({ type: "REPLACE_ALL", colors: DEFAULT_PALETTE.map((c) => c.hex) });
    pushToast(tr("toast.workspaceReset"), "check");
  };
  const onResetWorkspace = () => {
    requestConfirm({
      title: "Reset the whole workspace?",
      body: "Every saved palette, theme, macro, plugin, asset and project will be gone for good.",
      confirmLabel: "Reset everything",
      onConfirm: resetWorkspaceNow,
    });
  };

  const executeStep = (step) => {
    switch (step.type) {
      case "generate": {
        const colors = generateHarmonyPalette(normalizeHex(step.params.baseHex) || step.params.baseHex, step.params.harmonyType, step.params.count);
        dispatch({ type: "REPLACE_ALL", colors });
        break;
      }
      case "regenerate":
        dispatch({ type: "REGENERATE", harmonyType: step.params.harmonyType });
        break;
      case "shuffle":
        dispatch({ type: "SHUFFLE" });
        break;
      case "save_palette":
        setSavedPalettes((prev) => [...prev, { id: uid(), name: step.params.name || "Workflow palette", colors: paletteRef.current.colors.map((c) => c.hex) }]);
        break;
      case "set_theme_mode":
        setTheme(step.params.mode);
        break;
      case "copy_css":
        copyToClipboard(paletteToCss(paletteRef.current.colors.map((c) => c.hex)));
        break;
      case "copy_json":
        copyToClipboard(paletteToJson(paletteRef.current.colors.map((c) => c.hex)));
        break;
      case "navigate":
        setActiveTab(step.params.tab);
        break;
      default:
        break;
    }
  };

  const runMacro = async (macro) => {
    setRunningMacroId(macro.id);
    for (let i = 0; i < macro.steps.length; i++) {
      const step = macro.steps[i];
      executeStep(step);
      const def = STEP_TYPES.find((s) => s.id === step.type);
      pushToast(tr("toast.stepRunning", { step: i + 1, total: macro.steps.length, label: tr(`workflow.step.${step.type}`) }), "check");
      await new Promise((res) => setTimeout(res, 600));
    }
    setRunningMacroId(null);
  };


  // Projects: SQLite-backed (src-tauri/src/commands/projects.rs) when running in
  // Tauri, durable across restarts, and queryable, unlike the old array-in-a-
  // JSON-blob approach. Falls back to the original in-memory behavior when
  // previewed in a plain browser tab (no Rust side to call).
  const onSaveProject = async (name, notes) => {
    const colorsHex = paletteState.colors.map((c) => c.hex);
    if (isTauri()) {
      try {
        const created = await dbCreateProject(name, notes, colorsHex, harmonyType);
        setProjects((prev) => [created, ...prev]);
      } catch (e) {
        pushToast(tr("toast.projectSaveFailed"), "info");
      }
      return;
    }
    setProjects((prev) => [...prev, { id: uid(), name, notes, colors: colorsHex, harmonyType, createdAt: new Date().toISOString() }]);
  };
  const onLoadProject = (id) => { const p = projects.find((x) => x.id === id); if (p) { dispatch({ type: "REPLACE_ALL", colors: p.colors }); if (p.harmonyType) setHarmonyType(p.harmonyType); } };
  const deleteProjectNow = async (id) => {
    if (isTauri()) {
      try { await dbDeleteProject(id); } catch (e) { pushToast(tr("toast.projectDeleteFailed"), "info"); return; }
    }
    setProjects((prev) => prev.filter((x) => x.id !== id));
  };
  const onDeleteProject = (id) => {
    const p = projects.find((x) => x.id === id);
    requestConfirm({
      title: "Delete this project?",
      body: `"${p?.name || "This project"}" will be gone for good, export it first if you want a copy.`,
      confirmLabel: "Delete project",
      onConfirm: () => deleteProjectNow(id),
    });
  };
  const onExportProject = (id) => { const p = projects.find((x) => x.id === id); if (p) downloadTextFile(`verynie-${p.name.trim().toLowerCase().replace(/\s+/g, "-") || "project"}.json`, JSON.stringify(p, null, 2), "application/json"); };
  const onImportProject = async (parsed) => {
    if (!parsed || !Array.isArray(parsed.colors) || !parsed.colors.every(isValidHex)) { pushToast(tr("toast.badProjectFile"), "info"); return; }
    const name = parsed.name || "Imported project";
    const notes = parsed.notes || "";
    const projHarmonyType = parsed.harmonyType || "complementary";
    if (isTauri()) {
      try {
        const created = await dbCreateProject(name, notes, parsed.colors, projHarmonyType);
        setProjects((prev) => [created, ...prev]);
      } catch (e) {
        pushToast(tr("toast.projectImportFailed"), "info");
      }
      return;
    }
    setProjects((prev) => [...prev, { id: uid(), name, notes, colors: parsed.colors, harmonyType: projHarmonyType, createdAt: parsed.createdAt || new Date().toISOString() }]);
  };
  const onBackupAll = () => downloadTextFile("verynie-projects-backup.json", JSON.stringify(projects, null, 2), "application/json");


  const commandActions = useMemo(() => ([
    ...navItemsWithPlugins.map((n) => ({ id: "nav-" + n.id, label: tr("cmd.goto", { name: tr(n.label) }), icon: n.icon, run: () => setActiveTab(n.id), group: tr("cmd.group.navigate") })),
    { id: "theme", label: theme === "dark" ? tr("cmd.lightTheme") : tr("cmd.darkTheme"), icon: theme === "dark" ? Sun : Moon, run: () => setTheme(theme === "dark" ? "light" : "dark"), group: tr("cmd.group.view") },
    { id: "resetWorkspace", label: tr("topbar.resetWorkspace"), icon: Trash2, run: onResetWorkspace, group: tr("cmd.group.app") },
    ...FLOATING_PANEL_KINDS.map((k) => ({ id: "panel-" + k.id, label: tr("cmd.openPanel", { name: tr(k.label) }), icon: k.icon, run: () => onSpawnPanel(k.id), group: tr("cmd.group.panels") })),
    { id: "regen", label: tr("cmd.regen"), icon: RefreshCw, run: () => dispatch({ type: "REGENERATE", harmonyType }), group: tr("cmd.group.palette") },
    { id: "shuffle", label: tr("cmd.shuffle"), icon: Shuffle, run: () => dispatch({ type: "SHUFFLE" }), group: tr("cmd.group.palette") },
    { id: "undo", label: tr("topbar.undo"), icon: RotateCcw, run: () => dispatch({ type: "UNDO" }), group: tr("cmd.group.history") },
    { id: "redo", label: tr("topbar.redo"), icon: RotateCw, run: () => dispatch({ type: "REDO" }), group: tr("cmd.group.history") },
    { id: "copycss", label: tr("cmd.copycss"), icon: Copy, run: () => { copyToClipboard(paletteToCss(paletteState.colors.map((c) => c.hex))); pushToast(tr("toast.cssCopied"), "check"); }, group: tr("cmd.group.export") },
    { id: "export", label: tr("cmd.exportDialog"), icon: Download, run: () => setShowExportModal(true), group: tr("cmd.group.export") },
    { id: "save", label: tr("cmd.savePalette"), icon: Save, run: () => setShowSaveModal(true), group: tr("cmd.group.palette") },
  ]), [theme, harmonyType, paletteState.colors, lang]);

  if (!licenseChecked) {
    return <div className="h-screen w-full flex items-center justify-center" style={{ background: "#0b0d12", color: "#e8eaf0" }}>Loading...</div>;
  }
  if (!licensed) {
    return <LicenseScreen onActivated={() => setLicensed(true)} />;
  }

  return (
    <I18nCtx.Provider value={i18n}>
    <ModeCtx.Provider value={theme}>
    <ThemeCtx.Provider value={t}>
      <style>{`
        ${FONT_IMPORT}
        * { box-sizing: border-box; }
        html, body { margin:0; padding:0; overflow-x:hidden; }
        .nav-rail { scrollbar-width:none; -ms-overflow-style:none; }
        .nav-rail::-webkit-scrollbar { width:0; height:0; display:none; }
        ::-webkit-scrollbar { width:9px; height:9px; }
        ::-webkit-scrollbar-thumb { background:${t.border}; border-radius:6px; }
        ::-webkit-scrollbar-track { background:transparent; }
        input[type=range] { -webkit-appearance:none; appearance:none; height:5px; border-radius:3px; background:${t.surface2}; outline:none; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:15px; height:15px; border-radius:50%; background:${t.accent}; border:2px solid ${t.surface}; cursor:pointer; box-shadow:0 1px 3px rgba(0,0,0,0.3); }
        input[type=range]::-moz-range-thumb { width:15px; height:15px; border-radius:50%; background:${t.accent}; border:2px solid ${t.surface}; cursor:pointer; }
        @keyframes fadeIn { from { opacity:0; transform: translateY(3px); } to { opacity:1; transform:translateY(0); } }
        ::selection { background: ${t.accent}55; }
        button { font-family: inherit; }
        :focus-visible { outline: 2px solid ${t.accent}; outline-offset: 2px; border-radius: 4px; }
        button:focus:not(:focus-visible) { outline: none; }
      `}</style>
      <div className="h-screen w-full flex flex-col" style={{ background: t.canvas, fontFamily: FONT_BODY }}>
        <TopBar theme={theme} toggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")} onOpenCommandPalette={() => setCmdOpen(true)} canUndo={canUndo} canRedo={canRedo} onUndo={() => dispatch({ type: "UNDO" })} onRedo={() => dispatch({ type: "REDO" })} dockOpen={dockOpen} onToggleDock={() => setDockOpen((v) => !v)} syncStatus={syncStatus} onResetWorkspace={onResetWorkspace} onSpawnPanel={onSpawnPanel} onOpenSettings={() => setShowSettingsModal(true)} onOpenWelcome={() => setShowWelcome(true)} isNarrow={isNarrow} lang={lang} onSetLang={setLanguage} />
        <div className="flex flex-1 min-h-0">
          <NavRail
            activeTab={activeTab} setActiveTab={setActiveTab} items={navItemsWithPlugins}
            compact={effectiveSidebarCompact} onToggleCompact={toggleSidebarCompact} canToggleCompact={!isNarrow}
            collapsedGroups={collapsedNavGroups} onToggleGroup={toggleNavGroup}
          />
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
            <TabErrorBoundary resetKey={activeTab}>
            {activeTab === "overview" && <OverviewTab colors={paletteState.colors} theme={theme} setActiveTab={setActiveTab} />}
            {activeTab === "intelligence" && <IntelligenceTab inspectedHex={inspectedHex} setInspectedHex={setInspectedHex} harmonyType={harmonyType} setHarmonyType={setHarmonyType} dispatch={dispatch} pushToast={pushToast} />}
            {activeTab === "palette" && <PaletteTab colors={paletteState.colors} dispatch={dispatch} harmonyType={harmonyType} setHarmonyType={setHarmonyType} savedPalettes={savedPalettes} onSavePalette={onSavePalette} onLoadPalette={onLoadPalette} onDeletePalette={onDeletePalette} setInspectedHex={setInspectedHex} pushToast={pushToast} />}
            {activeTab === "brand" && <BrandStrategyTab colors={paletteState.colors} dispatch={dispatch} setInspectedHex={setInspectedHex} pushToast={pushToast} />}
            {activeTab === "psychology" && <ColorPsychologyTab colors={paletteState.colors} />}
            {activeTab === "projects" && <ProjectsTab projects={projects} currentColors={paletteState.colors} currentHarmonyType={harmonyType} onSaveProject={onSaveProject} onLoadProject={onLoadProject} onDeleteProject={onDeleteProject} onExportProject={onExportProject} onImportProject={onImportProject} onBackupAll={onBackupAll} pushToast={pushToast} />}
            {activeTab === "accessibility" && <AccessibilityTab colors={paletteState.colors} inspectedHex={inspectedHex} />}
            {activeTab === "similarity" && <SimilarityTab colors={paletteState.colors} inspectedHex={inspectedHex} />}
            {activeTab === "labs" && <LabsTab colors={paletteState.colors} inspectedHex={inspectedHex} />}
            {activeTab === "gradient" && <GradientTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "dataviz" && <DataVizTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "print" && <PrintProductionTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "extract" && <ExtractTab dispatch={dispatch} pushToast={pushToast} assets={assets} presetImage={pendingExtractImage} />}
            {activeTab === "assets" && (
              <AssetsTab
                assets={assets} onAdd={onAddAssets} onRename={onRenameAsset} onTag={onTagAsset}
                onDelete={onDeleteAsset} onExtract={onExtractAsset} onQuickAddLogo={onQuickAddLogo}
              />
            )}
            {activeTab === "fonts" && <FontsTab colors={paletteState.colors} />}
            {activeTab === "batch" && <BatchTab colors={paletteState.colors} dispatch={dispatch} pushToast={pushToast} />}
            {activeTab === "ai" && <AITab colors={paletteState.colors} dispatch={dispatch} pushToast={pushToast} />}
            {activeTab === "workflows" && (
              <WorkflowsTab macros={macros} onSaveMacro={onSaveMacro} onDeleteMacro={onDeleteMacro} onRunMacro={runMacro} runningId={runningMacroId} />
            )}
            {activeTab === "explorer" && (
              <ColorExplorerTab colors={paletteState.colors} dispatch={dispatch} setInspectedHex={setInspectedHex} pushToast={pushToast} />
            )}
            {activeTab === "themestudio" && (
              <ThemeStudioTab
                mode={theme} onSetMode={onSetMode} override={customOverride} onApply={setCustomOverride}
                savedThemes={savedThemes} onSaveTheme={onSaveTheme} onUpdateTheme={onUpdateTheme}
                onLoadTheme={onLoadTheme} onDeleteTheme={onDeleteTheme} onDuplicateTheme={onDuplicateTheme}
                onExportTheme={onExportTheme} onExportAll={onExportAllThemes} onImportTheme={onImportTheme}
                colors={paletteState.colors}
              />
            )}
            {activeTab === "plugins" && (
              <PluginsTab colors={paletteState.colors} savedPlugins={savedPlugins} onSavePlugin={onSavePlugin} onDeletePlugin={onDeletePlugin} onApplyResult={onApplyPluginResult} onTogglePin={onTogglePin} />
            )}
            {activeTab.startsWith("plugin:") && (() => {
              const p = savedPlugins.find((sp) => `plugin:${sp.id}` === activeTab);
              return p ? <PinnedPluginView plugin={p} colors={paletteState.colors} onApplyResult={onApplyPluginResult} /> : null;
            })()}
            {activeTab === "exportcenter" && <ExportCenterTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "health" && <HealthReportTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "history" && <HistoryTab history={paletteState.history} historyIndex={paletteState.historyIndex} onJump={(i) => dispatch({ type: "JUMP_TO_HISTORY", index: i })} />}
            {activeTab === "mockup" && <MockupTab colors={paletteState.colors} pushToast={pushToast} />}
            {activeTab === "learning" && <LearningTab setActiveTab={setActiveTab} />}
            </TabErrorBoundary>
          </main>
          {dockOpen && !isNarrow && (
            <InspectorDock
              width={dockWidth} onWidthChange={setDockWidth}
              inspectedHex={inspectedHex} setInspectedHex={setInspectedHex}
              colors={paletteState.colors}
            />
          )}
          {dockOpen && isNarrow && (
            <div
              className="fixed inset-0 z-40 flex justify-end"
              style={{ background: "rgba(6,8,14,0.55)" }}
              onClick={() => setDockOpen(false)}
            >
              <div onClick={(e) => e.stopPropagation()} style={{ width: "min(86vw, 360px)" }}>
                <InspectorDock
                  width="100%" onWidthChange={() => {}} resizable={false} onClose={() => setDockOpen(false)}
                  inspectedHex={inspectedHex} setInspectedHex={setInspectedHex}
                  colors={paletteState.colors}
                />
              </div>
            </div>
          )}
        </div>
        <ActivePaletteDock
          colors={paletteState.colors} dispatch={dispatch}
          harmonyType={harmonyType} setHarmonyType={setHarmonyType}
          onInspect={(hex) => { setInspectedHex(hex); setActiveTab("intelligence"); }}
          pushToast={pushToast}
          onOpenSaveModal={() => setShowSaveModal(true)}
          onOpenExportModal={() => setShowExportModal(true)}
          isNarrow={isNarrow}
        />
        <ToastStack toasts={toasts} />
        {floatingPanels.map((p) => {
          const kindDef = FLOATING_PANEL_KINDS.find((k) => k.id === p.kind);
          if (!kindDef) return null;
          return (
            <FloatingWindow
              key={p.id} id={p.id} title={tr(kindDef.label)} icon={kindDef.icon}
              x={p.x} y={p.y} width={p.width} height={p.height} zIndex={p.zIndex}
              onMove={onMovePanel} onResize={onResizePanel} onClose={onClosePanel} onFocus={onFocusPanel}
            >
              {p.kind === "notes" && <NotesPanelContent value={p.data || ""} onChange={(v) => onUpdatePanelData(p.id, v)} />}
              {p.kind === "convert" && <ConvertPanelContent hex={inspectedHex} />}
              {p.kind === "history" && <HistoryPanelContent history={paletteState.history} historyIndex={paletteState.historyIndex} onJump={(i) => dispatch({ type: "JUMP_TO_HISTORY", index: i })} />}
            </FloatingWindow>
          );
        })}
        <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} actions={commandActions} />
        {showSaveModal && <SavePaletteModal colors={paletteState.colors} onClose={() => setShowSaveModal(false)} onSave={(name) => { onSavePalette(name); setShowSaveModal(false); pushToast("Palette saved", "check"); }} />}
        {showExportModal && <ExportModal colors={paletteState.colors} onClose={() => setShowExportModal(false)} pushToast={pushToast} />}
        {showSettingsModal && <SettingsModal onClose={() => setShowSettingsModal(false)} pushToast={pushToast} onApplyBuiltin={onApplyBuiltin} override={customOverride} lang={lang} onSetLang={setLanguage} />}
        {showWelcome && <WelcomeModal onDismiss={dismissWelcome} onGoTo={(id) => { setActiveTab(id); dismissWelcome(); }} />}
        {confirmState && (
          <ConfirmModal
            title={confirmState.title} body={confirmState.body}
            confirmLabel={confirmState.confirmLabel} cancelLabel={confirmState.cancelLabel} danger={confirmState.danger !== false}
            onConfirm={() => { confirmState.onConfirm(); closeConfirm(); }}
            onCancel={closeConfirm}
          />
        )}
      </div>
    </ThemeCtx.Provider>
    </ModeCtx.Provider>
    </I18nCtx.Provider>
  );
}

export default VerynieApp;
