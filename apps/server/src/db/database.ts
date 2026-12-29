import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { DatabaseSync as NodeDatabaseSync } from "node:sqlite";
import { EASYOBS_META } from "@kawsar/shared";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export interface MigrationDef {
  version: number;
  name: string;
  sql: string;
}

export const MIGRATIONS: readonly MigrationDef[] = [
  {
    version: 1,
    name: "001_init_kawsar_easyobs",
    sql: `
      CREATE TABLE IF NOT EXISTS kawsar_easyobs_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS broadcast_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS undo_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        brand_id TEXT NOT NULL,
        on_air_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_undo_history_brand
        ON undo_history(brand_id, id DESC);

      CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        filename TEXT NOT NULL,
        url TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS obs_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        host TEXT NOT NULL DEFAULT '127.0.0.1',
        port INTEGER NOT NULL DEFAULT 4455,
        password TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 2,
    name: "002_phase2_automation_security",
    sql: `
      CREATE TABLE IF NOT EXISTS brands (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );

      INSERT OR IGNORE INTO brands (id, name, is_active, created_at)
      VALUES ('kawsar_easyobs_default_brand', 'easyOBS নিউজ ২৪', 1, strftime('%s', 'now') * 1000);

      CREATE TABLE IF NOT EXISTS rundown_cues (
        id TEXT PRIMARY KEY,
        brand_id TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        cue_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_rundown_brand_order
        ON rundown_cues(brand_id, sort_order ASC);

      CREATE TABLE IF NOT EXISTS ad_impressions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        brand_id TEXT NOT NULL,
        slot_key TEXT NOT NULL,
        ad_label TEXT NOT NULL,
        started_at INTEGER NOT NULL,
        ended_at INTEGER,
        duration_sec REAL NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_ad_impressions_brand
        ON ad_impressions(brand_id, started_at DESC);

      CREATE TABLE IF NOT EXISTS access_tokens (
        token TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        role TEXT NOT NULL,
        expires_at INTEGER,
        revoked_at INTEGER,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS soundboard_clips (
        id TEXT PRIMARY KEY,
        brand_id TEXT NOT NULL,
        clip_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 3,
    name: "003_phase3_sports_social",
    sql: `
      CREATE TABLE IF NOT EXISTS sports_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sports_undo (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        brand_id TEXT NOT NULL,
        state_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sports_undo_brand
        ON sports_undo(brand_id, id DESC);

      CREATE TABLE IF NOT EXISTS social_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 4,
    name: "004_phase4_webrtc_studio",
    sql: `
      CREATE TABLE IF NOT EXISTS studio_rooms (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS iso_recordings (
        id TEXT PRIMARY KEY,
        brand_id TEXT NOT NULL,
        room_id TEXT NOT NULL,
        peer_name TEXT NOT NULL,
        filename TEXT NOT NULL,
        url TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_iso_recordings_brand
        ON iso_recordings(brand_id, created_at DESC);
    `
  },
  {
    version: 5,
    name: "005_phase5_ai_media_streaming",
    sql: `
      CREATE TABLE IF NOT EXISTS production_tools_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS rtmp_secrets (
        dest_id TEXT PRIMARY KEY,
        brand_id TEXT NOT NULL,
        stream_key TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 6,
    name: "006_phase7_multiplatform",
    sql: `
      CREATE TABLE IF NOT EXISTS multiplatform_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS platform_secrets (
        account_id TEXT PRIMARY KEY,
        brand_id TEXT NOT NULL,
        stream_key TEXT NOT NULL DEFAULT '',
        api_token TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 7,
    name: "007_phase8_aidirector_mojo",
    sql: `
      CREATE TABLE IF NOT EXISTS aidirector_mojo_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mojo_secrets (
        brand_id TEXT PRIMARY KEY,
        telegram_bot_token TEXT NOT NULL DEFAULT '',
        whatsapp_secret TEXT NOT NULL DEFAULT '',
        llm_api_key TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      );
    `
  },
  {
    version: 8,
    name: "008_phase9_tvdata_playout_ops",
    sql: `
      CREATE TABLE IF NOT EXISTS tvdata_ops_state (
        brand_id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `
  }
] as const;

export class EasyObsDatabase {
  public readonly db: NodeDatabaseSync;
  public readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.runMigrations();
  }

  private getCurrentVersion(): number {
    const tableCheck = this.db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='kawsar_easyobs_meta'"
      )
      .get() as { name?: string } | undefined;

    if (!tableCheck?.name) {
      return 0;
    }

    const row = this.db
      .prepare("SELECT value FROM kawsar_easyobs_meta WHERE key = 'schema_version'")
      .get() as { value?: string } | undefined;

    return row?.value ? Number.parseInt(row.value, 10) || 0 : 0;
  }

  private runMigrations(): void {
    const currentVersion = this.getCurrentVersion();
    const pending = MIGRATIONS.filter((m) => m.version > currentVersion);
    if (pending.length === 0) {
      return;
    }

    // Create safe pre-migration backup when upgrading an existing database
    if (currentVersion > 0 && fs.existsSync(this.dbPath)) {
      const backupPath = `${this.dbPath}.bak-v${currentVersion}`;
      if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(this.dbPath, backupPath);
      }
    }

    for (const migration of pending) {
      this.db.exec("BEGIN;");
      try {
        this.db.exec(migration.sql);
        this.db
          .prepare(
            "INSERT OR REPLACE INTO kawsar_easyobs_meta (key, value) VALUES (?, ?)"
          )
          .run("schema_version", String(migration.version));
        this.db
          .prepare(
            "INSERT OR REPLACE INTO kawsar_easyobs_meta (key, value) VALUES (?, ?)"
          )
          .run("app_id", EASYOBS_META.appId);
        this.db
          .prepare(
            "INSERT OR REPLACE INTO kawsar_easyobs_meta (key, value) VALUES (?, ?)"
          )
          .run("author_id", EASYOBS_META.authorId);
        this.db.exec("COMMIT;");
      } catch (err) {
        this.db.exec("ROLLBACK;");
        throw err;
      }
    }
  }

  getSchemaVersion(): number {
    return this.getCurrentVersion();
  }

  close(): void {
    this.db.close();
  }
}
