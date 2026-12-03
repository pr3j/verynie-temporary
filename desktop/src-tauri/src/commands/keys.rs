//! Secure storage for user-supplied AI provider API keys.
//!
//! Keys are written to the OS credential store via the `keyring` crate, 
//! Keychain on macOS, Credential Manager on Windows, Secret Service (or the
//! kernel keyutils fallback) on Linux, and never touch localStorage, disk
//! in plaintext, or the webview's JS context. The frontend only ever learns
//! *whether* a key is set (`has_api_key`), never its value.

use keyring::Entry;
use serde::Serialize;

/// Keychain/Credential Manager entries are namespaced by this service name
/// so Verynie's entries don't collide with any other app's.
const SERVICE: &str = "com.verynie.app";

fn entry_for(provider: &str) -> Result<Entry, String> {
    Entry::new(SERVICE, provider).map_err(|e| format!("Could not open OS keychain: {e}"))
}

#[derive(Serialize)]
pub struct KeyStatus {
    pub provider: String,
    pub has_key: bool,
}

/// Saves (or overwrites) the API key for a provider ("anthropic", "openai", ...).
#[tauri::command]
pub fn save_api_key(provider: String, api_key: String) -> Result<(), String> {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        return Err("API key cannot be empty".into());
    }
    entry_for(&provider)?
        .set_password(trimmed)
        .map_err(|e| format!("Could not save key to OS keychain: {e}"))
}

/// Returns whether a key is currently saved for a provider, without exposing it.
#[tauri::command]
pub fn has_api_key(provider: String) -> Result<bool, String> {
    match entry_for(&provider)?.get_password() {
        Ok(_) => Ok(true),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(e) => Err(format!("Could not read OS keychain: {e}")),
    }
}

/// Lists key-presence status for every provider Verynie knows about, in one call.
#[tauri::command]
pub fn list_api_key_status() -> Result<Vec<KeyStatus>, String> {
    ["anthropic", "openai"]
        .into_iter()
        .map(|provider| {
            let has_key = has_api_key(provider.to_string())?;
            Ok(KeyStatus {
                provider: provider.to_string(),
                has_key,
            })
        })
        .collect()
}

#[tauri::command]
pub fn delete_api_key(provider: String) -> Result<(), String> {
    match entry_for(&provider)?.delete_password() {
        Ok(_) => Ok(()),
        Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Could not delete key from OS keychain: {e}")),
    }
}

/// Internal helper (not a Tauri command) used by `commands::ai` to fetch the
/// raw key value server-side, right before making the HTTP request.
pub(crate) fn get_api_key_internal(provider: &str) -> Result<String, String> {
    entry_for(provider)?
        .get_password()
        .map_err(|_| format!("No {provider} API key saved yet, add one in Settings."))
}
