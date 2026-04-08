import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, 'teslottery.db');

const db = new Database(dbPath);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS referral_links (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    url           TEXT    NOT NULL,
    slug          TEXT    NOT NULL UNIQUE,
    verified_at   TEXT,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    removal_token TEXT    NOT NULL
  )
`);

export default db;
