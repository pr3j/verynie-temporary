/**
 * Keeps the system tray icon in sync with the active interface theme.
 * The Rust side (src-tauri/src/commands/tray.rs) fills the logo mask from
 * verynie.svg with the accent color whenever the theme changes. The mask
 * keeps the artwork's transparency and fills the whole square.
 */
import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./tauri-env";

export async function updateTrayIcon(accent: string): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke("update_tray_icon", { accent });
  } catch (e) {
    // Tray updates are cosmetic; never let them take down the UI.
  }
}
