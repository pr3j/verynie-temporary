//! Commands for the native color engine (`crate::color`). Image bytes cross
//! the invoke bridge as a base64 string rather than a raw byte array/buffer, 
//! a plain `String` argument is simple, well-supported JSON, and a data URL
//! (what the frontend already has in memory, from `FileReader.readAsDataURL`
//! or an asset already stored that way) is already base64 after its comma,
//! so the frontend does zero extra encoding work either. This sidesteps
//! needing to assume a particular raw-byte IPC API is available on whatever
//! Tauri 2.x point release ends up installed.

use base64::{engine::general_purpose::STANDARD, Engine as _};

use crate::color::{ase, extract};

#[tauri::command]
pub fn extract_palette(image_base64: String, method: String, max_colors: usize) -> Result<Vec<String>, String> {
    let bytes = STANDARD
        .decode(image_base64.trim())
        .map_err(|e| format!("Image data wasn't valid base64: {e}"))?;
    extract::extract_palette(&bytes, &method, max_colors)
}

/// Returns the built .ase file as raw bytes (as a JSON array of numbers, 
/// palettes are a handful of swatches, so payload size here is a non-issue,
/// unlike the multi-megabyte image case `extract_palette` has to be careful
/// about). The frontend hands these straight to `saveBinaryFileNative`.
#[tauri::command]
pub fn build_ase_file(colors: Vec<String>) -> Vec<u8> {
    ase::build_ase(&colors)
}
