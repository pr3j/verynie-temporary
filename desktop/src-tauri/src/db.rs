use rusqlite::Connection;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

/// Wraps the single SQLite connection Verynie keeps open for its lifetime.
/// A single `Mutex<Connection>` is intentionally simple: Projects reads/writes
/// are small and infrequent (human-triggered, not a hot path), so a connection
/// pool would be overkill here. If a future engine needs concurrent heavy
/// SQLite access, reach for `r2d2_sqlite` instead of hand-rolling pooling.
pub struct DbConnection(pub Mutex<Connection>);

/// Opens (creating if necessary) `<app-data-dir>/verynie.sqlite` and applies
/// schema migrations. Called once from `lib.rs` during app setup.
pub fn init_db(app_handle: &AppHandle) -> Connection {
    let app_dir = app_handle
        .path()
        .app_data_dir()
        .expect("resolve app data dir");

    std::fs::create_dir_all(&app_dir).expect("create app data dir");

    let db_path = app_dir.join("verynie.sqlite");
    let conn = Connection::open(&db_path).expect("open sqlite database");

    conn.pragma_update(None, "journal_mode", "WAL")
        .expect("enable WAL journal mode");
    conn.pragma_update(None, "foreign_keys", "ON")
        .expect("enable foreign keys");

    run_migrations(&conn);
    conn
}

fn run_migrations(conn: &Connection) {
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS schema_meta (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        -- Projects: named palette snapshots. Ported from the in-memory
        -- `projects` array in App.tsx's REPLACE_ALL/SAVE flow; this is the
        -- durable, queryable replacement called for in the handoff notes.
        CREATE TABLE IF NOT EXISTS projects (
            id           TEXT PRIMARY KEY,
            name         TEXT NOT NULL,
            notes        TEXT NOT NULL DEFAULT '',
            colors_json  TEXT NOT NULL,      -- JSON array of hex strings
            harmony_type TEXT NOT NULL DEFAULT 'complementary',
            created_at   TEXT NOT NULL,      -- ISO 8601
            updated_at   TEXT NOT NULL       -- ISO 8601
        );

        CREATE INDEX IF NOT EXISTS idx_projects_updated_at
            ON projects (updated_at DESC);
        "#,
    )
    .expect("run sqlite migrations");

    conn.execute(
        "INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('schema_version', '1')",
        [],
    )
    .expect("record schema version");
}
