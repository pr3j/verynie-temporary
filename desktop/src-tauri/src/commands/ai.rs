//! Native AI backend for the assistant panel.
//!
//! Four providers are supported:
//!
//! * `anthropic`  - Claude, via https://api.anthropic.com
//! * `openai`     - OpenAI, via https://api.openai.com
//! * `ollama`     - a local Ollama server (default http://127.0.0.1:11434)
//! * `lmstudio`   - a local LM Studio server (default http://127.0.0.1:1234)
//!
//! The two local providers speak the OpenAI chat-completions wire format, so
//! they share one code path. Neither needs an API key, and neither sends
//! anything off the machine.
//!
//! Everything happens in Rust rather than the webview: the hosted providers'
//! keys are read straight out of the OS keychain (see `commands::keys`) right
//! before the request goes out, so a key is never exposed to devtools or to
//! any script running in the page.
//!
//! The response schema is fixed: the model is instructed to answer with a
//! single JSON object, and this module normalizes whatever comes back (fenced
//! code blocks, leading prose, and so on) into that shape before returning it.

use std::time::Duration;

use serde::{Deserialize, Serialize};

use super::keys::get_api_key_internal;

const DEFAULT_OLLAMA_BASE: &str = "http://127.0.0.1:11434";
const DEFAULT_LMSTUDIO_BASE: &str = "http://127.0.0.1:1234";

/// Local models are frequently slow on first token (model load, cold weights),
/// so local calls get a much longer budget than the hosted ones.
const HOSTED_TIMEOUT_SECS: u64 = 90;
const LOCAL_TIMEOUT_SECS: u64 = 300;

#[derive(Deserialize)]
pub struct AiChatRequest {
    /// "anthropic" | "openai" | "ollama" | "lmstudio"
    pub provider: String,
    pub message: String,
    #[serde(rename = "paletteHexes")]
    pub palette_hexes: Vec<String>,
    /// Model id. Hosted providers fall back to a sensible default; local
    /// providers need one the user actually has pulled/loaded.
    #[serde(default)]
    pub model: Option<String>,
    /// Override for the local server address, e.g. "http://192.168.1.20:11434".
    #[serde(rename = "baseUrl", default)]
    pub base_url: Option<String>,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct AiChatResult {
    #[serde(rename = "type")]
    pub kind: String, // "palette" | "message"
    pub message: String,
    #[serde(default)]
    pub colors: Vec<String>,
}

fn system_prompt(palette_hexes: &[String]) -> String {
    format!(
        "You are the assistant built into Verynie, a professional color tool. \
         Answer with one strict JSON object and nothing else. No markdown fences, \
         no text before or after the object. Shape: \
         {{\"type\": \"palette\" | \"message\", \"message\": string (1 to 3 short \
         sentences, plain and concrete), \"colors\": string[] (3 to 7 hex codes, \
         only when type is \"palette\")}}. Choose type \"palette\" whenever the \
         user asks for colors to be generated, improved, transformed or \
         suggested. The palette the user is working on right now is {}.",
        serde_json::to_string(palette_hexes).unwrap_or_else(|_| "[]".to_string())
    )
}

fn normalize_base(raw: Option<&String>, fallback: &str) -> String {
    let value = raw
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| fallback.to_string());
    value.trim_end_matches('/').to_string()
}

fn openai_chat_url(base: &str) -> String {
    // Accept either "http://host:port" or "http://host:port/v1" so the field is
    // forgiving about how much of the path someone pastes in.
    if base.ends_with("/v1") {
        format!("{base}/chat/completions")
    } else {
        format!("{base}/v1/chat/completions")
    }
}

fn openai_models_url(base: &str) -> String {
    if base.ends_with("/v1") {
        format!("{base}/models")
    } else {
        format!("{base}/v1/models")
    }
}

/// Pulls the JSON object out of a model reply that may be wrapped in a fenced
/// code block, prefixed with prose, or trailed by an explanation.
fn parse_model_json(raw_text: &str) -> Result<AiChatResult, String> {
    let cleaned = raw_text.replace("```json", "").replace("```", "");
    let trimmed = cleaned.trim();

    if let Ok(parsed) = serde_json::from_str::<AiChatResult>(trimmed) {
        return Ok(parsed);
    }

    // Fall back to the outermost brace pair, which covers replies that start
    // with "Sure, here you go:" or similar.
    if let (Some(start), Some(end)) = (trimmed.find('{'), trimmed.rfind('}')) {
        if end > start {
            if let Ok(parsed) = serde_json::from_str::<AiChatResult>(&trimmed[start..=end]) {
                return Ok(parsed);
            }
        }
    }

    Err(format!(
        "The model's reply could not be read as JSON. It said: {}",
        trimmed.chars().take(400).collect::<String>()
    ))
}

fn client_for(secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(secs))
        .build()
        .map_err(|e| format!("Could not start an HTTP client: {e}"))
}

async fn call_anthropic(req: &AiChatRequest) -> Result<AiChatResult, String> {
    let api_key = get_api_key_internal("anthropic")?;
    let model = req
        .model
        .clone()
        .filter(|m| !m.trim().is_empty())
        .unwrap_or_else(|| "claude-sonnet-4-5".to_string());
    let sys = system_prompt(&req.palette_hexes);

    let body = serde_json::json!({
        "model": model,
        "max_tokens": 1200,
        "messages": [{
            "role": "user",
            "content": format!("{sys}\n\nUser request: {}", req.message)
        }],
    });

    let res = client_for(HOSTED_TIMEOUT_SECS)?
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .header("content-type", "application/json")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Could not reach Anthropic: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("Anthropic replied {status}: {text}"));
    }

    let data: serde_json::Value = res
        .json()
        .await
        .map_err(|e| format!("Could not read Anthropic's reply: {e}"))?;

    let text = data["content"]
        .as_array()
        .map(|blocks| {
            blocks
                .iter()
                .filter_map(|b| b["text"].as_str())
                .collect::<Vec<_>>()
                .join("")
        })
        .unwrap_or_default();

    parse_model_json(&text)
}

async fn call_openai(req: &AiChatRequest) -> Result<AiChatResult, String> {
    let api_key = get_api_key_internal("openai")?;
    let model = req
        .model
        .clone()
        .filter(|m| !m.trim().is_empty())
        .unwrap_or_else(|| "gpt-4o-mini".to_string());
    let sys = system_prompt(&req.palette_hexes);

    let body = serde_json::json!({
        "model": model,
        "response_format": { "type": "json_object" },
        "messages": [
            { "role": "system", "content": sys },
            { "role": "user", "content": req.message },
        ],
    });

    let res = client_for(HOSTED_TIMEOUT_SECS)?
        .post("https://api.openai.com/v1/chat/completions")
        .bearer_auth(api_key)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Could not reach OpenAI: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("OpenAI replied {status}: {text}"));
    }

    let data: serde_json::Value = res
        .json()
        .await
        .map_err(|e| format!("Could not read OpenAI's reply: {e}"))?;

    let text = data["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or_default();

    parse_model_json(text)
}

/// Shared path for anything that speaks OpenAI's chat-completions format.
/// Used by both local providers so the behavior stays identical between them.
async fn call_openai_compatible(
    req: &AiChatRequest,
    base: &str,
    default_model: Option<&str>,
    label: &str,
) -> Result<AiChatResult, String> {
    let model = req
        .model
        .clone()
        .filter(|m| !m.trim().is_empty())
        .or_else(|| default_model.map(|m| m.to_string()))
        .ok_or_else(|| {
            format!("Pick a model for {label} first. Verynie can list the ones you have installed.")
        })?;

    let sys = system_prompt(&req.palette_hexes);
    let url = openai_chat_url(base);

    let body = serde_json::json!({
        "model": model,
        "temperature": 0.7,
        "stream": false,
        "messages": [
            { "role": "system", "content": sys },
            { "role": "user", "content": req.message },
        ],
    });

    let res = client_for(LOCAL_TIMEOUT_SECS)?
        .post(&url)
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            format!("Could not reach {label} at {base}. Is the server running? ({e})")
        })?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!(
            "{label} replied {status}: {}. If it mentions an unknown model, pick one of the \
             installed models in Settings.",
            text.chars().take(300).collect::<String>()
        ));
    }

    let data: serde_json::Value = res
        .json()
        .await
        .map_err(|e| format!("Could not read {label}'s reply: {e}"))?;

    let text = data["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or_default();

    parse_model_json(text)
}

#[tauri::command]
pub async fn ai_chat(req: AiChatRequest) -> Result<AiChatResult, String> {
    match req.provider.as_str() {
        "anthropic" => call_anthropic(&req).await,
        "openai" => call_openai(&req).await,
        "ollama" => {
            let base = normalize_base(req.base_url.as_ref(), DEFAULT_OLLAMA_BASE);
            call_openai_compatible(&req, &base, Some("llama3.2"), "Ollama").await
        }
        "lmstudio" => {
            let base = normalize_base(req.base_url.as_ref(), DEFAULT_LMSTUDIO_BASE);
            call_openai_compatible(&req, &base, None, "LM Studio").await
        }
        other => Err(format!(
            "'{other}' is not a provider Verynie knows. Use anthropic, openai, ollama or lmstudio."
        )),
    }
}

#[derive(Deserialize)]
pub struct AiListModelsRequest {
    pub provider: String,
    #[serde(rename = "baseUrl", default)]
    pub base_url: Option<String>,
}

/// Asks a local server which models it currently has, so the model field can
/// be a real picker instead of something the user has to remember.
#[tauri::command]
pub async fn ai_list_models(req: AiListModelsRequest) -> Result<Vec<String>, String> {
    let (base, label) = match req.provider.as_str() {
        "ollama" => (
            normalize_base(req.base_url.as_ref(), DEFAULT_OLLAMA_BASE),
            "Ollama",
        ),
        "lmstudio" => (
            normalize_base(req.base_url.as_ref(), DEFAULT_LMSTUDIO_BASE),
            "LM Studio",
        ),
        other => {
            return Err(format!(
                "'{other}' does not expose a local model list. Only ollama and lmstudio do."
            ))
        }
    };

    let url = openai_models_url(&base);
    let res = client_for(20)?
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Could not reach {label} at {base}. Is the server running? ({e})"))?;

    if !res.status().is_success() {
        let status = res.status();
        let text = res.text().await.unwrap_or_default();
        return Err(format!("{label} replied {status}: {text}"));
    }

    let data: serde_json::Value = res
        .json()
        .await
        .map_err(|e| format!("Could not read {label}'s model list: {e}"))?;

    let mut models: Vec<String> = data["data"]
        .as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|m| m["id"].as_str().map(|s| s.to_string()))
                .collect()
        })
        .unwrap_or_default();

    models.sort();
    models.dedup();

    if models.is_empty() {
        return Err(format!(
            "{label} answered, but reported no models. Load or pull a model there first."
        ));
    }

    Ok(models)
}
