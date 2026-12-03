//! Draws the tray icon so it always matches the active interface theme.
//!
//! The webview calls `update_tray_icon` whenever the applied theme changes
//! (including the built-in mh3nj themes). The mark itself is not redrawn here:
//! `tray_mark::MARK_ALPHA` is a coverage mask generated from verynie.svg by
//! `scripts/tray-mark.mjs`, so the tray shows the real logo at full size,
//! transparent, tinted with the theme's accent color. No background tile.

use tauri::AppHandle;

mod tray_mark {
    include!("tray_mark.rs");
}

fn parse_hex(hex: &str) -> Result<(u8, u8, u8), String> {
    let h = hex.trim().trim_start_matches('#');
    if h.len() != 6 {
        return Err(format!("bad hex color: {hex}"));
    }
    let n = u32::from_str_radix(h, 16).map_err(|_| format!("bad hex color: {hex}"))?;
    Ok((((n >> 16) & 0xff) as u8, ((n >> 8) & 0xff) as u8, (n & 0xff) as u8))
}

fn draw_icon(accent: &str) -> Result<tauri::image::Image<'static>, String> {
    let (r, g, b) = parse_hex(accent)?;

    const SIZE: u32 = tray_mark::MARK_SIZE;
    let mut rgba = Vec::with_capacity((SIZE * SIZE * 4) as usize);

    for pixel in tray_mark::MARK_ALPHA {
        rgba.extend_from_slice(&[r, g, b, pixel]);
    }

    Ok(tauri::image::Image::new_owned(rgba, SIZE, SIZE))
}

/// Redraws the tray icon in the active theme's accent color. Called by the
/// frontend every time the applied theme changes.
#[tauri::command]
pub fn update_tray_icon(app: AppHandle, accent: String) -> Result<(), String> {
    let icon = draw_icon(&accent)?;
    if let Some(tray) = app.tray_by_id("main") {
        tray.set_icon(Some(icon))
            .map_err(|e| format!("could not set tray icon: {e}"))?;
    }
    Ok(())
}

/// The tray icon used before the frontend has loaded its stored theme, in the
/// logo's own teal.
pub fn default_tray_icon() -> tauri::image::Image<'static> {
    draw_icon("#00A6A6").expect("default tray icon must be drawable")
}
