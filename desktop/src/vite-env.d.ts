/// <reference types="vite/client" />

// The window.storage contract installed by src/lib/storage.ts before first
// render, matches the shape App.tsx already codes against (it originally
// targeted the artifact sandbox's window.storage; see that file's header
// comment for the full rationale).
interface Window {
  storage?: {
    get(key: string, shared?: boolean): Promise<{ key: string; value: string; shared: boolean } | null>;
    set(key: string, value: string, shared?: boolean): Promise<{ key: string; value: string; shared: boolean } | null>;
    delete(key: string, shared?: boolean): Promise<{ key: string; deleted: boolean; shared: boolean } | null>;
    list(prefix?: string, shared?: boolean): Promise<{ keys: string[]; prefix?: string; shared: boolean } | null>;
  };
}
