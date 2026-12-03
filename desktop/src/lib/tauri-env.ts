/**
 * True when running inside the Tauri webview shell, false when running as a
 * plain browser page (e.g. `vite dev` opened directly in a browser tab for
 * quick UI iteration without the Rust side). Every native-only integration
 * (storage, AI proxy, native dialogs, keychain) checks this first and falls
 * back to a browser-safe behavior otherwise, so `npm run dev` in a browser
 * still renders the full UI for fast iteration.
 */
export function isTauri(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}
