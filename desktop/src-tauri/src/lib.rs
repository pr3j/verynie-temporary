mod color;
mod commands;
mod db;

use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};
use tauri_plugin_store::StoreExt;

use commands::{ai, autostart, color as color_cmds, keys, license, projects, tray};
use db::DbConnection;

/// Key the frontend writes via window.storage.set("prefs:closeToTray", "true"/"false", false)
/// (see src/lib/storage.ts's namespacedKey -- "user:" prefix, shared=false) and this reads
/// directly from the same tauri-plugin-store file on the window's close event, since that
/// decision has to be made from Rust regardless of whether the webview is responsive.
const STORE_FILE: &str = "verynie-store.json";
const CLOSE_TO_TRAY_KEY: &str = "user:prefs:closeToTray";

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let handle = app.handle();

            let conn = db::init_db(handle);
            app.manage(DbConnection(Mutex::new(conn)));

            // --- system tray -------------------------------------------------
            // NOTE: tray/menu APIs are one of the areas most likely to have
            // drifted slightly across Tauri 2.x point releases -- if `cargo
            // build` reports a signature mismatch here, check the `tauri::tray`
            // and `tauri::menu` docs for the installed version.
            let show_item = MenuItem::with_id(app, "show", "Show Verynie", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Verynie", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            TrayIconBuilder::with_id("main")
                .icon(tray::default_tray_icon())
                .tooltip("Verynie")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // --- start hidden when launched via "run at login as tray" ------
            // The window is configured `"visible": false` in tauri.conf.json
            // specifically so this is the ONLY place that ever shows it on
            // startup -- avoids a visible flash for the tray-launch case.
            // src-tauri/src/commands/autostart.rs is what registers this
            // `--tray` argument with the OS's login-item launch command.
            let launched_to_tray = std::env::args().any(|a| a == "--tray");
            if !launched_to_tray {
                show_main_window(handle);
            }

            Ok(())
        })
        // --- close-to-tray ---------------------------------------------------
        // When the preference is on, closing the window hides it (and the
        // process, and the tray icon) instead of quitting. Reads directly from
        // the tauri-plugin-store file rather than round-tripping through the
        // frontend, since the frontend may not be responsive when this fires.
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let close_to_tray = window
                    .app_handle()
                    .store(STORE_FILE)
                    .ok()
                    .and_then(|store| store.get(CLOSE_TO_TRAY_KEY))
                    .and_then(|v| v.as_str().map(|s| s == "true"))
                    .unwrap_or(false);

                if close_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            // AI Assistant (native HTTP call; hosted providers plus local Ollama / LM Studio)
            ai::ai_chat,
            ai::ai_list_models,
            // Secure API key storage (OS keychain via `keyring`)
            keys::save_api_key,
            keys::has_api_key,
            keys::list_api_key_status,
            keys::delete_api_key,
            // Projects (SQLite -- durable + queryable)
            projects::list_projects,
            projects::create_project,
            projects::update_project,
            projects::delete_project,
            projects::get_project,
            // Run at login / run at login as tray
            autostart::set_autostart,
            autostart::get_autostart_status,
            // Native color engine, full-resolution image extraction, ASE export
            color_cmds::extract_palette,
            color_cmds::build_ase_file,
            // License (file-based, verified offline)
            license::license_status,
            license::activate_license,
            // Tray icon recolored to match the active interface theme
            tray::update_tray_icon,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Verynie application");
}
