//! Durable, queryable replacement for the web build's in-memory `projects`
//! array. This is the piece the handoff notes called out specifically:
//! "Simplest viable path: ... `rusqlite` (SQLite) for anything that benefits
//! from real querying: Projects and the Time Machine especially."
//!
//! `HistoryTab` (the undo/redo timeline) intentionally stays exactly as it
//! was, an in-memory `useReducer` array, because it's tightly coupled to
//! live undo/redo and wasn't already persisted across sessions in the web
//! build either (only the *current* palette was). Migrating it to SQLite is
//! a reasonable follow-up, but it touches `paletteReducer`'s core action
//! flow, and that reducer is explicitly the app's single source of truth, 
//! not something to restructure without a compiler in the loop to catch
//! mistakes. Left as a documented next step (see README).

use chrono::Utc;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

use crate::db::DbConnection;

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub notes: String,
    pub colors: Vec<String>,
    #[serde(rename = "harmonyType")]
    pub harmony_type: String,
    #[serde(rename = "createdAt")]
    pub created_at: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: String,
}

fn row_to_project(row: &rusqlite::Row) -> rusqlite::Result<Project> {
    let colors_json: String = row.get("colors_json")?;
    let colors: Vec<String> = serde_json::from_str(&colors_json).unwrap_or_default();
    Ok(Project {
        id: row.get("id")?,
        name: row.get("name")?,
        notes: row.get("notes")?,
        colors,
        harmony_type: row.get("harmony_type")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
    })
}

#[tauri::command]
pub fn list_projects(db: State<DbConnection>) -> Result<Vec<Project>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, name, notes, colors_json, harmony_type, created_at, updated_at
             FROM projects ORDER BY updated_at DESC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], row_to_project)
        .map_err(|e| e.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_project(
    db: State<DbConnection>,
    name: String,
    notes: String,
    colors: Vec<String>,
    // Tauri auto-converts JS camelCase ("harmonyType") to this snake_case
    // Rust argument name when the frontend calls invoke(), no manual
    // rename attribute needed (or valid, on a bare fn parameter).
    harmony_type: String,
) -> Result<Project, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    let colors_json = serde_json::to_string(&colors).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO projects (id, name, notes, colors_json, harmony_type, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
        params![id, name, notes, colors_json, harmony_type, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(Project {
        id,
        name,
        notes,
        colors,
        harmony_type,
        created_at: now.clone(),
        updated_at: now,
    })
}

#[tauri::command]
pub fn update_project(
    db: State<DbConnection>,
    id: String,
    name: String,
    notes: String,
    colors: Vec<String>,
    harmony_type: String,
) -> Result<Project, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let colors_json = serde_json::to_string(&colors).map_err(|e| e.to_string())?;

    let updated = conn
        .execute(
            "UPDATE projects SET name = ?2, notes = ?3, colors_json = ?4, harmony_type = ?5, updated_at = ?6
             WHERE id = ?1",
            params![id, name, notes, colors_json, harmony_type, now],
        )
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err(format!("No project found with id {id}"));
    }

    let created_at: String = conn
        .query_row(
            "SELECT created_at FROM projects WHERE id = ?1",
            params![id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;

    Ok(Project {
        id,
        name,
        notes,
        colors,
        harmony_type,
        created_at,
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_project(db: State<DbConnection>, id: String) -> Result<(), String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM projects WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_project(db: State<DbConnection>, id: String) -> Result<Option<Project>, String> {
    let conn = db.0.lock().map_err(|e| e.to_string())?;
    conn.query_row(
        "SELECT id, name, notes, colors_json, harmony_type, created_at, updated_at
         FROM projects WHERE id = ?1",
        params![id],
        row_to_project,
    )
    .optional()
    .map_err(|e| e.to_string())
}
