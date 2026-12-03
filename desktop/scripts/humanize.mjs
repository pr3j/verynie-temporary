/**
 * Removes em dashes and typical machine-written phrasing from the project's
 * text, and prints every single change so the result can be reviewed rather
 * than trusted.
 *
 * Usage:
 *   node scripts/humanize.mjs --dry     report the changes without writing
 *   node scripts/humanize.mjs           apply them
 */
import fs from "node:fs";
import path from "node:path";

const APPLY = process.argv.includes("--apply");

const ROOTS = ["src", "src-tauri/src"];
const EXTRA = ["index.html", "README.md", "src-tauri/tauri.conf.json", "src-tauri/Cargo.toml", "package.json"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".rs", ".css", ".html", ".json", ".md", ".toml"]);

/** Words that start a fresh independent clause, where a period reads better than a comma. */
const CLAUSE_STARTERS = new Set([
  "it", "this", "that", "these", "those", "they", "there", "nothing", "never",
  "you", "we", "turning", "leaving", "giving", "making", "keeping", "starting",
  "there's", "that's", "it's", "they're", "you're", "we're",
]);

/** Phrases that read as machine-written and have simple human counterparts. */
const PHRASE_SWAPS = [
  [/\bit's worth noting that\b/gi, "note that"],
  [/\bit is worth noting that\b/gi, "note that"],
  [/\bin today's fast-paced\b/gi, "in the"],
  [/\bcutting-edge\b/gi, "modern"],
  [/\bgame-chang(er|ing)\b/gi, "big"],
  [/\bseamlessly\b/gi, "cleanly"],
  [/\bunleash\b/gi, "open up"],
  [/\bempower(s|ing)?\b/gi, "help"],
  [/\belevate\b/gi, "lift"],
  [/\bdelve into\b/gi, "look at"],
  [/\ba testament to\b/gi, "a sign of"],
  [/\bthe realm of\b/gi, "the world of"],
];

function collectFiles() {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === "target" || entry.name === ".git") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (EXTENSIONS.has(path.extname(entry.name))) out.push(full);
    }
  };
  ROOTS.forEach((r) => { if (fs.existsSync(r)) walk(r); });
  EXTRA.forEach((f) => { if (fs.existsSync(f)) out.push(f); });
  return out;
}

/**
 * Replaces a dash sitting between words. Returns the new text plus a record of
 * what changed so it can be printed.
 */
function replaceDashes(text, report, file) {
  // Numeric ranges use an en dash for real. "0-360" and "20-40" must stay
  // ranges, so those get a plain hyphen back before anything else runs.
  text = text.replace(/(\d)[\u2014\u2013](\d)/g, "$1-$2");

  // Spaced form, the overwhelmingly common case: "word, word".
  text = text.replace(/[ \t][\u2014\u2013][ \t]/g, (match, offset) => {
    const next = text.slice(offset + match.length, offset + match.length + 24);
    const prev = text.slice(Math.max(0, offset - 30), offset);
    const trimmedNext = next.trimStart();
    const firstChar = trimmedNext[0] || "";
    const word = (trimmedNext.match(/^[A-Za-z']+/) || [""])[0];
    const lower = word.toLowerCase();

    let replacement;
    if (firstChar === "{" || /[0-9]/.test(firstChar)) {
      replacement = ": ";
    } else if (/[A-Z]/.test(firstChar)) {
      replacement = ": ";
    } else if (CLAUSE_STARTERS.has(lower)) {
      replacement = ". " + firstChar.toUpperCase();
    } else {
      replacement = ", ";
    }

    report.push({ file, prev: prev.trim().slice(-26), next: trimmedNext.slice(0, 30), replacement: replacement.trim() });
    return replacement;
  });

  // Anything left had no space on both sides, so a comma is the only sensible
  // reading of it. Whitespace is absorbed so no stray space is left behind.
  text = text.replace(/[ \t]*[\u2014\u2013][ \t]*/g, (match, offset) => {
    report.push({
      file,
      prev: text.slice(Math.max(0, offset - 24), offset).replace(/\s+/g, " ").trim(),
      next: text.slice(offset + match.length, offset + match.length + 24).replace(/\s+/g, " ").trim().slice(0, 30),
      replacement: ", ",
    });
    return ", ";
  });

  return text;
}

let totalChanges = 0;
const files = collectFiles();

for (const file of files) {
  const original = fs.readFileSync(file, "utf8");
  let text = original;
  const report = [];

  text = replaceDashes(text, report, file);

  for (const [pattern, to] of PHRASE_SWAPS) {
    text = text.replace(pattern, (m) => {
      report.push({ file, prev: "(phrase)", next: m, replacement: to });
      return to;
    });
  }

  if (text !== original) {
    totalChanges += report.length;
    console.log(`\n=== ${file} (${report.length} changes) ===`);
    report.forEach((r) => {
      console.log(`  ...${r.prev} [-> ${r.replacement}] ${r.next}...`);
    });
    if (APPLY) fs.writeFileSync(file, text);
  }
}

console.log(`\n${APPLY ? "Applied" : "Would apply"} ${totalChanges} changes across ${files.length} files.`);
if (!APPLY) console.log("Re-run with --apply to write them.");
