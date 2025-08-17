import * as SQLite from "expo-sqlite";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";

let dbRef = null;

export function getDb() {
  if (dbRef) return dbRef;
  try {
    if (SQLite.openDatabaseSync) {
      dbRef = SQLite.openDatabaseSync("litefit.db");
      return dbRef;
    }
    return null;
  } catch (e) {
    console.warn("DB open failed:", e);
    return null;
  }
}

export function hasSyncApi() {
  return !!SQLite.openDatabaseSync;
}

export async function ensureDb() {
  const db = getDb();
  if (!db) return false;

  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      sex TEXT,
      age INTEGER,
      height_cm REAL,
      weight_kg REAL,
      activity TEXT,
      goal TEXT,
      target_kcal REAL,
      p_target REAL,
      c_target REAL,
      f_target REAL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS targets (
      date TEXT PRIMARY KEY,
      kcal REAL, p REAL, c REAL, f REAL
    );

    CREATE TABLE IF NOT EXISTS meal_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT,
      name TEXT,
      qty REAL,
      kcal REAL, p REAL, c REAL, f REAL
    );

    CREATE TABLE IF NOT EXISTS workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT,
      template TEXT
    );

    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_id INTEGER,
      exercise TEXT,
      reps INTEGER,
      weight REAL
    );

    CREATE TABLE IF NOT EXISTS foods_custom (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT,
      qty REAL,
      kcal REAL, p REAL, c REAL, f REAL,
      barcode TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_foods_custom_barcode ON foods_custom(barcode);
  `);
  return true;
}

// wrappers
export function run(db, sql, params = []) { return db.runSync(sql, params); }
export function getAll(db, sql, params = []) { return db.getAllSync(sql, params); }
export function getFirst(db, sql, params = []) { const rows = db.getAllSync(sql, params); return rows?.[0]; }

// Export DB via share sheet
export async function exportDb() {
  const sqliteDir = FileSystem.documentDirectory + "SQLite/";
  const src = sqliteDir + "litefit.db";
  const dest = FileSystem.cacheDirectory + "litefit-backup.db";
  try {
    await FileSystem.copyAsync({ from: src, to: dest });
    await Sharing.shareAsync(dest, { mimeType: "application/octet-stream", dialogTitle: "Share LiteFit DB" });
  } catch (e) {
    console.warn("Export failed", e);
  }
}

// Danger: reset data (drop tables)
export async function resetDb() {
  const db = getDb();
  if (!db) return;
  db.execSync(`
    DROP TABLE IF EXISTS workout_sets;
    DROP TABLE IF EXISTS workouts;
    DROP TABLE IF EXISTS meal_logs;
    DROP TABLE IF EXISTS targets;
    DROP TABLE IF EXISTS foods_custom;
    DROP TABLE IF EXISTS profile;
  `);
  await ensureDb();
}
