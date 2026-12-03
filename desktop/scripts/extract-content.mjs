/**
 * Generates src/lib/i18n/enContent.ts from the app's content data.
 *
 * The dictionaries are the translation checklist for the de/fa passes, so
 * every string the four content modules show today is captured here under a
 * stable key, as identity English entries.
 *
 * Regenerate with: node scripts/extract-content.mjs
 *
 * Approach:
 *  - Read the raw source of each content module and transpile it to CommonJS
 *    with typescript.transpileModule.
 *  - Evaluate each module in a `new Function("require", "module", "exports",
 *    code)` sandbox. Relative imports get stub implementations (the color
 *    VALUES do not matter here, only names/notes/labels, so the stubs return
 *    constant colors).
 *  - Walk the evaluated data structures and emit Dict entries.
 *  - HARMONY_TYPES lives in App.tsx, which imports React and the world, so it
 *    is regex-parsed from the raw source instead of being evaluated.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const srcDir = path.join(root, "src", "lib");
const outFile = path.join(root, "src", "lib", "i18n", "enContent.ts");

/* ------------------------------- sandbox ---------------------------------- */

// Stub for ./colorKit. Only the shapes matter: hexToHsl/hexToRgb/rgbToHsl
// return objects, hslToHex/hslToRgb/rgbToHex return "#000000", clamp passes
// its first argument through, uid returns incrementing unique strings.
let uidSeq = 0;
const colorKitStub = {
  hexToHsl: () => ({ h: 0, s: 0, l: 0 }),
  hexToRgb: () => ({ r: 0, g: 0, b: 0 }),
  rgbToHsl: () => ({ h: 0, s: 0, l: 0 }),
  hslToHex: () => "#000000",
  hslToRgb: () => ({ r: 0, g: 0, b: 0 }),
  rgbToHex: () => "#000000",
  clamp: (x) => x,
  uid: () => `stub-uid-${++uidSeq}`,
  contrastRatio: () => 21,
};

const registry = new Map();

function loadModule(absPath) {
  const key = path.resolve(absPath);
  if (registry.has(key)) return registry.get(key);

  const source = fs.readFileSync(key, "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;

  const module = { exports: {} };
  const require = (spec) => {
    if (spec === "./colorKit") return colorKitStub;
    if (spec === "./colorFamilies") {
      return loadModule(path.join(srcDir, "colorFamilies.ts"));
    }
    if (spec === "./roles") {
      return loadModule(path.join(srcDir, "roles.ts"));
    }
    throw new Error(`Unexpected import specifier "${spec}" in ${key}`);
  };

  const fn = new Function("require", "module", "exports", js);
  fn(require, module, module.exports);
  registry.set(key, module.exports);
  return module.exports;
}

/* --------------------------- harmony type labels --------------------------- */

function extractHarmonyTypes() {
  const appSource = fs.readFileSync(path.join(root, "src", "App.tsx"), "utf8");
  const blockMatch = appSource.match(/const HARMONY_TYPES = \[([\s\S]*?)\];/);
  if (!blockMatch) throw new Error("HARMONY_TYPES array not found in src/App.tsx");
  const pairs = {};
  const entryRe = /\{\s*id:\s*["']([^"']+)["'],\s*label:\s*["']([^"']+)["']\s*\}/g;
  let m;
  while ((m = entryRe.exec(blockMatch[1])) !== null) {
    pairs[m[1]] = m[2];
  }
  if (Object.keys(pairs).length === 0) {
    throw new Error("HARMONY_TYPES entries could not be parsed");
  }
  return pairs;
}

/* ---------------------------- entry collection ----------------------------- */

const entries = new Map();
const warnings = [];
const dashReplacements = [];

/**
 * The one exception to "text is exactly the source": em dashes (U+2014) and
 * en dashes (U+2013) are replaced with a comma so the copy stays natural.
 */
function cleanText(text) {
  if (typeof text !== "string") return text;
  let out = text;
  if (/[\u2013\u2014]/.test(out)) {
    const replaced = out
      .replace(/\s*\u2014\s*/g, ", ")
      .replace(/\s*\u2013\s*/g, ", ");
    dashReplacements.push({ from: text, to: replaced });
    out = replaced;
  }
  return out;
}

function add(key, value) {
  if (typeof key !== "string" || key.length === 0) return;
  const v = cleanText(value);
  if (entries.has(key)) {
    const existing = entries.get(key);
    if (existing !== v) {
      warnings.push(`Key collision "${key}": "${existing}" vs "${v}" (kept the first)`);
    }
    return;
  }
  entries.set(key, v);
}

/* ------------------------- 1. lessons.ts content --------------------------- */

const lessonsMod = loadModule(path.join(srcDir, "lessons.ts"));

for (const track of lessonsMod.LESSON_TRACKS || []) {
  add(`track.${track.id}.label`, track.label);
  add(`track.${track.id}.blurb`, track.blurb);
}

for (const lesson of lessonsMod.LESSONS || []) {
  const id = lesson.id;
  add(`lesson.${id}.title`, lesson.title);
  add(`lesson.${id}.summary`, lesson.summary);

  (lesson.sections || []).forEach((section, i) => {
    add(`lesson.${id}.section.${i}.heading`, section.heading);
    (section.body || []).forEach((p, j) => {
      add(`lesson.${id}.section.${i}.body.${j}`, p);
    });
    (section.bullets || []).forEach((b, j) => {
      add(`lesson.${id}.section.${i}.bullets.${j}`, b);
    });
    if (section.example) {
      add(`lesson.${id}.section.${i}.example.label`, section.example.label);
      if (section.example.note !== undefined) {
        add(`lesson.${id}.section.${i}.example.note`, section.example.note);
      }
    }
  });

  (lesson.keyPoints || []).forEach((kp, i) => {
    add(`lesson.${id}.keypoint.${i}`, kp);
  });

  if (lesson.practice) {
    add(`lesson.${id}.practice.title`, lesson.practice.title);
    (lesson.practice.steps || []).forEach((step, i) => {
      add(`lesson.${id}.practice.step.${i}`, step);
    });
  }

  if (lesson.related) {
    add(`lesson.${id}.related.label`, lesson.related.label);
  }
}

const glossaryCategories = new Set();
for (const term of lessonsMod.GLOSSARY || []) {
  add(`glossary.term.${term.term}.def`, term.def);
  if (term.detail !== undefined) {
    add(`glossary.term.${term.term}.detail`, term.detail);
  }
  if (term.category !== undefined && !glossaryCategories.has(term.category)) {
    glossaryCategories.add(term.category);
    add(`glossary.category.${term.category}`, term.category);
  }
}

/* --------------------- 2. colorFamilies.ts tree content -------------------- */

const familiesMod = loadModule(path.join(srcDir, "colorFamilies.ts"));

const emptyNotesSkipped = [];
function walkFamily(node) {
  if (!node || typeof node !== "object") return;
  if (typeof node.name === "string" && node.name.length > 0) {
    add(`families.name.${node.name}`, node.name);
  }
  if (typeof node.note === "string") {
    if (node.note.trim().length === 0) {
      emptyNotesSkipped.push(node.name || "(unnamed)");
    } else {
      add(`families.note.${node.note}`, node.note);
    }
  }
  (node.children || []).forEach(walkFamily);
}
// COLOR_ROOT is the whole explorer tree (the three worlds wrapping the
// families), so it captures every generated name/note including the runtime
// ladders like "Vivid reds lightest" and "Cool grey 70".
(familiesMod.COLOR_ROOT || []).forEach(walkFamily);

/* ------------------------------ 3. roles.ts -------------------------------- */

const rolesMod = loadModule(path.join(srcDir, "roles.ts"));

for (const kind of rolesMod.ROLE_KINDS || []) {
  add(`roles.kind.${kind.id}.label`, kind.label);
  add(`roles.kind.${kind.id}.hint`, kind.hint);
}
for (const preset of rolesMod.ROLE_PRESETS || []) {
  add(`roles.preset.${preset.id}.label`, preset.label);
  add(`roles.preset.${preset.id}.blurb`, preset.blurb);
}

/* ---------------------------- 4. brandEngine.ts ----------------------------- */

const brandMod = loadModule(path.join(srcDir, "brandEngine.ts"));

for (const [key, label] of Object.entries(brandMod.DIM_LABEL || {})) {
  add(`brand.dim.${key}.label`, label);
}
for (const [key, hint] of Object.entries(brandMod.DIM_HINT || {})) {
  add(`brand.dim.${key}.hint`, hint);
}

const briefFields = [
  ["name", true],
  ["canon", false],
  ["means", false],
  ["says", false],
  ["watchOut", false],
];
const briefListFields = ["goodFor", "examples"];

for (const brief of brandMod.ARCHETYPES || []) {
  for (const [field, required] of briefFields) {
    if (required || brief[field] !== undefined) {
      add(`brand.archetype.${brief.id}.${field}`, brief[field]);
    }
  }
  for (const field of briefListFields) {
    (brief[field] || []).forEach((item, i) => {
      add(`brand.archetype.${brief.id}.${field}.${i}`, item);
    });
  }
}

for (const brief of brandMod.INDUSTRIES || []) {
  for (const [field, required] of briefFields) {
    if (required || brief[field] !== undefined) {
      add(`brand.industry.${brief.id}.${field}`, brief[field]);
    }
  }
  for (const field of briefListFields) {
    (brief[field] || []).forEach((item, i) => {
      add(`brand.industry.${brief.id}.${field}.${i}`, item);
    });
  }
}

const harmonyTypes = extractHarmonyTypes();
const comboMissing = [];
for (const harmonyId of brandMod.COMBO_HARMONIES || []) {
  const label = harmonyTypes[harmonyId];
  if (label === undefined) {
    comboMissing.push(harmonyId);
    continue;
  }
  add(`brand.combo.${harmonyId}`, label);
}

/* ------------------------------- emit file --------------------------------- */

const sortedKeys = [...entries.keys()].sort();
const lines = sortedKeys.map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(entries.get(key))},`);

const header = [
  "// Generated by scripts/extract-content.mjs from the app's content data (lessons, families, roles, brand).",
  "// Identity English entries. These keys are the translation checklist for the de/fa dictionaries.",
  "// Regenerate with: node scripts/extract-content.mjs",
].join("\n");

const body = `${header}
import type { Dict } from "./index";

export const EN_CONTENT: Dict = {
${lines.join("\n")}
};
`;

fs.writeFileSync(outFile, body, "utf8");

/* ------------------------------ verification ------------------------------- */

const expected = [
  "lesson.what-color-is.title",
  "families.name.Red",
  "roles.kind.primary.label",
  "brand.dim.premium.label",
  "brand.combo.analogous",
  "glossary.term.Hue.def",
];
const missing = expected.filter((k) => !entries.has(k));
if (missing.length > 0) {
  throw new Error(`Sanity check failed, missing keys: ${missing.join(", ")}`);
}

function count(prefix) {
  return sortedKeys.filter((k) => k.startsWith(prefix)).length;
}

const report = {
  total: sortedKeys.length,
  "lesson.*": count("lesson."),
  "track.*": count("track."),
  "glossary.*": count("glossary."),
  "families.name.*": count("families.name."),
  "families.note.*": count("families.note."),
  "roles.kind.*": count("roles.kind."),
  "roles.preset.*": count("roles.preset."),
  "brand.*": count("brand."),
};

console.log(`Wrote ${outFile}`);
console.log(`Entries: ${report.total}`);
for (const [ns, n] of Object.entries(report)) {
  if (ns === "total") continue;
  console.log(`  ${ns}: ${n}`);
}
if (warnings.length > 0) {
  console.log("\nWarnings:");
  warnings.forEach((w) => console.log(`  ${w}`));
}
console.log(`\nDash replacements: ${dashReplacements.length}`);
dashReplacements.forEach((r) => {
  console.log(`  ${JSON.stringify(r.from)} -> ${JSON.stringify(r.to)}`);
});
console.log(`Nodes with empty notes skipped: ${emptyNotesSkipped.length}`);
console.log(`Combo harmonies missing from HARMONY_TYPES (not emitted): ${comboMissing.join(", ") || "none"}`);
