/**
 * Frontend side of secure AI provider key storage. The key itself is never
 * returned to JS/devtools, only presence/absence
 * (see src-tauri/src/commands/keys.rs for why).
 */
import { invoke } from "@tauri-apps/api/core";
import type { AiProvider } from "./ai";

export interface KeyStatus {
  provider: AiProvider;
  hasKey: boolean;
}

export async function saveApiKey(provider: AiProvider, apiKey: string): Promise<void> {
  return invoke("save_api_key", { provider, apiKey });
}

export async function hasApiKey(provider: AiProvider): Promise<boolean> {
  return invoke("has_api_key", { provider });
}

export async function listApiKeyStatus(): Promise<KeyStatus[]> {
  const raw = await invoke<{ provider: AiProvider; has_key: boolean }[]>(
    "list_api_key_status"
  );
  return raw.map((r) => ({ provider: r.provider, hasKey: r.has_key }));
}

export async function deleteApiKey(provider: AiProvider): Promise<void> {
  return invoke("delete_api_key", { provider });
}
