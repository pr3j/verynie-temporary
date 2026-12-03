/**
 * Real native "Save As" dialogs for Export Center / Projects, replacing the
 * Blob + synthetic `<a download>` click the web build used (that still
 * technically works inside a Tauri webview, but a packaged desktop app
 * should let the user actually choose where a file lands).
 *
 * Each helper here is used from App.tsx's existing downloadTextFile /
 * downloadDataUrl / downloadAse / downloadPaletteImage functions. Tthose
 * keep their original Blob-based bodies as the fallback path (used when
 * previewing in a plain browser tab), and call into these first when
 * running inside Tauri. See the small edit to those four functions.
 */
import { save, open } from "@tauri-apps/plugin-dialog";
import { writeFile, writeTextFile, readTextFile } from "@tauri-apps/plugin-fs";
import { isTauri } from "./tauri-env";

function extOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1);
}

/** Returns true if the file was saved, false if the user cancelled or this isn't Tauri. */
export async function saveTextFileNative(filename: string, content: string): Promise<boolean> {
  if (!isTauri()) return false;
  const ext = extOf(filename);
  const path = await save({
    defaultPath: filename,
    filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
  });
  if (!path) return false;
  await writeTextFile(path, content);
  return true;
}

export async function saveBinaryFileNative(filename: string, bytes: Uint8Array): Promise<boolean> {
  if (!isTauri()) return false;
  const ext = extOf(filename);
  const path = await save({
    defaultPath: filename,
    filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
  });
  if (!path) return false;
  await writeFile(path, bytes);
  return true;
}

export async function saveDataUrlFileNative(filename: string, dataUrl: string): Promise<boolean> {
  if (!isTauri()) return false;
  const res = await fetch(dataUrl);
  const buf = await res.arrayBuffer();
  return saveBinaryFileNative(filename, new Uint8Array(buf));
}

/**
 * Native "Open" dialog, JSON-only, single file. Returns the parsed JSON, or
 * null if the user cancelled, this isn't Tauri, or the file wasn't valid
 * JSON. Used by Projects and Theme Studio's Import buttons, the browser
 * fallback (a hidden `<input type="file">` + FileReader, unchanged) still
 * covers the plain-browser-preview path.
 */
export async function openJsonFileNative(): Promise<any | null> {
  if (!isTauri()) return null;
  const path = await open({
    multiple: false,
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!path || Array.isArray(path)) return null;
  try {
    const text = await readTextFile(path);
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}
