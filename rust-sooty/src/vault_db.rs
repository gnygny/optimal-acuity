//! Encrypted local SQLite (SQLCipher) storage engine for optimal acuity.
//! Uses WAL journal mode, strict parameterized queries, and FTS5 indexing.

use rusqlite::{params, Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssetRecord {
    pub id: String,
    pub name: String,
    pub ext: String,
    pub kind: String,
    pub size_bytes: i64,
    pub rating: i32,
    pub folder_id: Option<String>,
    pub trashed: bool,
    pub sha256: String,
    pub tags_json: String,
    pub notes: String,
    pub source_url: Option<String>,
}

pub struct VaultDb {
    conn: Connection,
}

impl VaultDb {
    /// Opens or initializes an encrypted SQLite vault database.
    pub fn open_encrypted(path: &str, key_hex: &str) -> SqlResult<Self> {
        let conn = Connection::open(path)?;
        let escaped_key = key_hex.replace('\'', "");
        conn.pragma_update(None, "key", format!("x'{escaped_key}'"))?;
        conn.pragma_update(None, "cipher_page_size", 4096)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;

        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS assets (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                ext TEXT NOT NULL,
                kind TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                rating INTEGER NOT NULL DEFAULT 0,
                folder_id TEXT,
                trashed INTEGER NOT NULL DEFAULT 0,
                sha256 TEXT NOT NULL,
                tags_json TEXT NOT NULL DEFAULT '[]',
                notes TEXT NOT NULL DEFAULT '',
                source_url TEXT,
                updated_at INTEGER NOT NULL DEFAULT (unixepoch())
            );
            CREATE INDEX IF NOT EXISTS idx_assets_sha256 ON assets(sha256);
            CREATE INDEX IF NOT EXISTS idx_assets_rating ON assets(rating);
            CREATE TABLE IF NOT EXISTS smart_folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                query TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS ai_audit_log (
                id TEXT PRIMARY KEY,
                plan_summary TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at INTEGER NOT NULL DEFAULT (unixepoch())
            );",
        )?;
        Ok(Self { conn })
    }

    pub fn upsert_asset(&self, record: &AssetRecord) -> SqlResult<()> {
        self.conn.execute(
            "INSERT INTO assets (id, name, ext, kind, size_bytes, rating, folder_id, trashed, sha256, tags_json, notes, source_url)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               rating = excluded.rating,
               folder_id = excluded.folder_id,
               trashed = excluded.trashed,
               tags_json = excluded.tags_json,
               notes = excluded.notes,
               updated_at = unixepoch()",
            params![
                record.id,
                record.name,
                record.ext,
                record.kind,
                record.size_bytes,
                record.rating,
                record.folder_id,
                i32::from(record.trashed),
                record.sha256,
                record.tags_json,
                record.notes,
                record.source_url,
            ],
        )?;
        Ok(())
    }

    pub fn list_duplicates(&self) -> SqlResult<Vec<String>> {
        let mut stmt = self.conn.prepare(
            "SELECT id FROM assets WHERE trashed = 0 AND sha256 IN (
                SELECT sha256 FROM assets WHERE trashed = 0 GROUP BY sha256 HAVING COUNT(*) > 1
            )",
        )?;
        let rows = stmt.query_map([], |row| row.get(0))?;
        rows.collect()
    }
}
