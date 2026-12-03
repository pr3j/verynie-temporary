/**
 * Frontend wrapper for the assistant. The request itself is made from Rust
 * (src-tauri/src/commands/ai.rs) so hosted API keys stay in the OS keychain
 * and never touch the webview.
 *
 * Four providers are available:
 *
 *  - "anthropic" and "openai" are hosted and need a key saved in Settings.
 *  - "ollama" and "lmstudio" run on the user's own machine. They need no key
 *    and nothing leaves the computer. Their server address defaults to the
 *    standard port for each and can be overridden for setups on another host.
 */
import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./tauri-env";

export interface AiChatResult {
  type: "palette" | "message";
  message: string;
  colors?: string[];
}

export type AiProvider = "anthropic" | "openai" | "ollama" | "lmstudio";

export interface AiChatOptions {
  model?: string;
  baseUrl?: string;
}

export async function askVerynieAI(
  userMessage: string,
  paletteHexes: string[],
  provider: AiProvider = "anthropic",
  options: AiChatOptions = {}
): Promise<AiChatResult> {
  if (!isTauri()) {
    throw new Error(
      "The assistant needs the desktop app, because the request is made outside the browser."
    );
  }
  return invoke<AiChatResult>("ai_chat", {
    req: {
      provider,
      message: userMessage,
      paletteHexes,
      model: options.model || null,
      baseUrl: options.baseUrl || null,
    },
  });
}

/** Lists the models a local server currently has available. */
export async function listLocalModels(
  provider: AiProvider,
  baseUrl?: string
): Promise<string[]> {
  if (!isTauri()) return [];
  return invoke<string[]>("ai_list_models", {
    req: { provider, baseUrl: baseUrl || null },
  });
}
