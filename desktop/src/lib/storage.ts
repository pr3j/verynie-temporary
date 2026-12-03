/**
 * `window.storage` polyfill for the desktop build.
 *
 * The ported App.tsx already calls `window.storage.get/set/delete(key,
 * shared)` for ALL of its cross-session persistence (saved palettes, saved
 * themes, macros, plugin library, asset library, projects, the single
 * "verynie:workspace" blob, see the `hasLoadedStorage` effect near the
 * bottom of App.tsx). That interface was originally provided by the
 * artifact sandbox; it does not exist in a packaged Tauri webview.
 *
 * Rather than touch every call site in a 5,500-line component, this installs
 * a `window.storage` object with the exact same shape, backed by
 * `tauri-plugin-store` (a JSON key-value file in the OS app-data directory).
 * That's it, persistence "just works" with zero App.tsx diffs.
 *
 * NOTE on scope: this generic blob store covers everything the web build
 * persisted. Projects additionally gets a *real* SQLite-backed CRUD API
 * (see src/lib/projects.ts + src-tauri/src/commands/projects.rs) per the
 * handoff's specific call-out that Projects benefits from real querying, 
 * VerynieApp's onSaveProject/onLoadProject/etc. are wired to that instead
 * of going through this blob store. Both can coexist safely.
 */
import { load, type Store } from "@tauri-apps/plugin-store";
import { isTauri } from "./tauri-env";

const STORE_FILE = "verynie-store.json";

let storePromise: Promise<Store> | null = null;
function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = load(STORE_FILE, { autoSave: false });
  }
  return storePromise;
}

function namespacedKey(key: string, shared: boolean): string {
  // Verynie is single-user/local, so "shared" has no separate audience here, 
  // it's still namespaced to avoid any accidental key collision if a future
  // engine reuses a bare key name in both a "shared" and "personal" sense.
  return (shared ? "shared:" : "user:") + key;
}

export interface StorageEntry {
  key: string;
  value: string;
  shared: boolean;
}

async function get(key: string, shared = false): Promise<StorageEntry | null> {
  const store = await getStore();
  const value = await store.get<string>(namespacedKey(key, shared));
  if (value === null || value === undefined) return null;
  return { key, value, shared };
}

async function set(key: string, value: string, shared = false): Promise<StorageEntry | null> {
  const store = await getStore();
  await store.set(namespacedKey(key, shared), value);
  await store.save();
  return { key, value, shared };
}

async function del(key: string, shared = false): Promise<{ key: string; deleted: boolean; shared: boolean } | null> {
  const store = await getStore();
  const deleted = await store.delete(namespacedKey(key, shared));
  await store.save();
  return { key, deleted, shared };
}

async function list(prefix = "", shared = false): Promise<{ keys: string[]; prefix?: string; shared: boolean } | null> {
  const store = await getStore();
  const ns = shared ? "shared:" : "user:";
  const all = await store.keys();
  const keys = all
    .filter((k) => k.startsWith(ns + prefix))
    .map((k) => k.slice(ns.length));
  return { keys, prefix, shared };
}

/**
 * In-memory fallback used only when the app is opened as a plain browser
 * page (no Tauri runtime), e.g. `npm run dev` previewed in a browser tab
 * for fast UI iteration on a machine without the Rust toolchain handy.
 * Data does not persist across reloads in that mode; that's expected, it's
 * a preview convenience, not a supported end-user path.
 */
function installBrowserFallback() {
  const mem = new Map<string, string>();
  (window as any).storage = {
    async get(key: string, shared = false) {
      const v = mem.get(namespacedKey(key, shared));
      return v === undefined ? null : { key, value: v, shared };
    },
    async set(key: string, value: string, shared = false) {
      mem.set(namespacedKey(key, shared), value);
      return { key, value, shared };
    },
    async delete(key: string, shared = false) {
      const existed = mem.delete(namespacedKey(key, shared));
      return { key, deleted: existed, shared };
    },
    async list(prefix = "", shared = false) {
      const ns = shared ? "shared:" : "user:";
      const keys = [...mem.keys()]
        .filter((k) => k.startsWith(ns + prefix))
        .map((k) => k.slice(ns.length));
      return { keys, prefix, shared };
    },
  };
}

/** Call once, before the app renders (see src/main.tsx). */
export function installWindowStorage() {
  if (!isTauri()) {
    installBrowserFallback();
    return;
  }
  (window as any).storage = { get, set, delete: del, list };
}
