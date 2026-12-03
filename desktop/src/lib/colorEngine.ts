/**
 * Native color engine, see src-tauri/src/color/ for the Rust implementation
 * and why this exists: it's the one engine in the app that's genuinely
 * compute-heavy (a real image, potentially millions of pixels) rather than
 * something already fast enough in JS. Everything else (harmony generation,
 * Delta-E, health scoring, batch conversion of a few hundred hex codes) was
 * deliberately left in JS, moving it to Rust would only add IPC latency
 * with no real speed benefit, and would turn currently-instant, synchronous
 * interactions (live-dragging the harmony wheel, typing a hex code) into
 * async calls with a loading state they don't need. See README.md's
 * "Rust conversion" section for the full reasoning.
 */
import { invoke } from "@tauri-apps/api/core";

export type ExtractMethod = "frequency" | "kmeans";

/**
 * Extracts a palette from a full-resolution image, natively. `imageBase64`
 * is the base64 payload of a data URL (i.e. `dataUrl.split(",")[1]`, no
 * extra encoding needed, since FileReader.readAsDataURL already produces
 * base64). Only call this inside Tauri.
 */
export async function extractPaletteNative(
  imageBase64: string,
  method: ExtractMethod,
  maxColors: number
): Promise<string[]> {
  return invoke<string[]>("extract_palette", { imageBase64, method, maxColors });
}

/** Builds a .ase file natively and returns its raw bytes. Only call inside Tauri. */
export async function buildAseFileNative(colors: string[]): Promise<Uint8Array> {
  const bytes = await invoke<number[]>("build_ase_file", { colors });
  return new Uint8Array(bytes);
}
