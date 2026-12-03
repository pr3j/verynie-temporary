//! "Run on start" / "run on start as tray", custom-built on the `auto-launch`
//! crate rather than `tauri-plugin-autostart`, so we have direct, version-
//! stable control over the extra `--tray` launch argument that decides
//! whether a login-triggered launch opens the window immediately or starts
//! tray-only (see `lib.rs`'s `setup()`, which checks for that argument).
//!
//! These commands are intentionally stateless: the frontend is the source of
//! truth for "which variant does the user want" (persisted via the existing
//! window.storage -> tauri-plugin-store polyfill, under prefs:autostartTray),
//! and passes that same `launch_to_tray` value on every call so the
//! `AutoLaunch` identity built here always matches what's actually
//! registered with the OS.

use auto_launch::AutoLaunch;
use serde::Serialize;

const APP_NAME: &str = "Verynie";

fn build(launch_to_tray: bool) -> Result<AutoLaunch, String> {
    let exe = std::env::current_exe()
        .map_err(|e| format!("Could not resolve this app's executable path: {e}"))?;
    let exe_str = exe
        .to_str()
        .ok_or_else(|| "Executable path is not valid UTF-8".to_string())?;
    let args: &[&str] = if launch_to_tray { &["--tray"] } else { &[] };
    Ok(AutoLaunch::new(APP_NAME, exe_str, args))
}

#[derive(Serialize)]
pub struct AutostartStatus {
    pub enabled: bool,
}

#[tauri::command]
pub fn set_autostart(enabled: bool, launch_to_tray: bool) -> Result<(), String> {
    let al = build(launch_to_tray)?;
    if enabled {
        al.enable()
            .map_err(|e| format!("Could not enable \"run at login\": {e}"))
    } else {
        al.disable()
            .map_err(|e| format!("Could not disable \"run at login\": {e}"))
    }
}

/// `launch_to_tray` here should be whatever the frontend currently has
/// stored for that preference, so the `AutoLaunch` identity checked matches
/// what would actually be (or already is) registered.
#[tauri::command]
pub fn get_autostart_status(launch_to_tray: bool) -> Result<AutostartStatus, String> {
    let al = build(launch_to_tray)?;
    let enabled = al.is_enabled().unwrap_or(false);
    Ok(AutostartStatus { enabled })
}
