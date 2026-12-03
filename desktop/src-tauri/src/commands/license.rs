use std::path::PathBuf;
use tauri::Manager;

fn license_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("license.json"))
}

#[tauri::command]
pub fn license_status(app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    let path = license_path(&app)?;
    if !path.is_file() {
        return Ok(serde_json::json!({"licensed": false, "reason": "no license file"}));
    }
    match dahgan_license::verify_license_file(&path) {
        Ok(lic) => {
            if lic.check_not_expired().is_ok() {
                Ok(serde_json::json!({"licensed": true}))
            } else {
                Ok(serde_json::json!({"licensed": false, "reason": "expired"}))
            }
        }
        Err(e) => Ok(serde_json::json!({"licensed": false, "reason": e.to_string()})),
    }
}

#[tauri::command]
pub fn activate_license(app: tauri::AppHandle, path: String) -> Result<serde_json::Value, String> {
    let lic = dahgan_license::verify_license_file(std::path::Path::new(&path))
        .map_err(|e| e.to_string())?;
    lic.check_not_expired().map_err(|e| e.to_string())?;
    let contents = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let dest = license_path(&app)?;
    std::fs::write(dest, contents).map_err(|e| e.to_string())?;
    Ok(serde_json::json!({"ok": true}))
}
