/**
 * "Run at login" / "run at login, straight to tray", see
 * src-tauri/src/commands/autostart.rs for why this is a small custom
 * implementation (via the `auto-launch` crate) rather than
 * `tauri-plugin-autostart`.
 */
import { invoke } from "@tauri-apps/api/core";

export async function setAutostart(enabled: boolean, launchToTray: boolean): Promise<void> {
  return invoke("set_autostart", { enabled, launchToTray });
}

export async function getAutostartStatus(launchToTray: boolean): Promise<{ enabled: boolean }> {
  return invoke("get_autostart_status", { launchToTray });
}
