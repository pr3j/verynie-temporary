/**
 * Replaces a block of src/App.tsx between two exact marker lines.
 *
 * Usage: node scripts/patch-block.mjs <file> <startMarkerLine> <stopMarkerLine> <newContentFile>
 *
 * Both markers must match a whole line (after trimming). Everything from the
 * start marker up to, but not including, the stop marker is replaced.
 */
import fs from "node:fs";

const [, , file, startMarker, stopMarker, newFile] = process.argv;

if (!file || !startMarker || !stopMarker || !newFile) {
  console.error("Usage: node scripts/patch-block.mjs <file> <start> <stop> <newContentFile>");
  process.exit(1);
}

const src = fs.readFileSync(file, "utf8");
const lines = src.split("\n");

const startIdx = lines.findIndex((l) => l.trim() === startMarker);
if (startIdx === -1) {
  console.error(`Start marker not found: ${startMarker}`);
  process.exit(1);
}

let stopIdx = -1;
for (let i = startIdx + 1; i < lines.length; i++) {
  if (lines[i].trim() === stopMarker) {
    stopIdx = i;
    break;
  }
}
if (stopIdx === -1) {
  console.error(`Stop marker not found after start: ${stopMarker}`);
  process.exit(1);
}

const replacement = fs.readFileSync(newFile, "utf8").replace(/\n+$/, "").split("\n");

const out = [...lines.slice(0, startIdx), ...replacement, ...lines.slice(stopIdx)];
fs.writeFileSync(file, out.join("\n"));

console.log(
  `Replaced ${file} lines ${startIdx + 1}-${stopIdx} (${stopIdx - startIdx} lines) with ${replacement.length} lines.`
);
