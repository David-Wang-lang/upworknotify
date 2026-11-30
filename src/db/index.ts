import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { databasePath } from "@/lib/config";
import * as schema from "@/db/schema";

type AppDatabase = BetterSQLite3Database<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
  sqlite?: Database.Database;
  drizzle?: AppDatabase;
  migrated?: boolean;
};

function openSqlite() {
  if (globalForDb.sqlite) return globalForDb.sqlite;
  const file = databasePath();
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  globalForDb.sqlite = sqlite;
  return sqlite;
}

export function getSqlite() {
  return openSqlite();
}

export function getDb() {
  if (!globalForDb.drizzle) globalForDb.drizzle = drizzle(openSqlite(), { schema });
  if (!globalForDb.migrated) {
    const sqlite = openSqlite();
    sqlite.pragma("foreign_keys = OFF");
    migrate(globalForDb.drizzle, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    sqlite.pragma("foreign_keys = ON");
    globalForDb.migrated = true;
  }
  return globalForDb.drizzle;
}

export function closeDb() {
  globalForDb.sqlite?.close();
  globalForDb.sqlite = undefined;
  globalForDb.drizzle = undefined;
  globalForDb.migrated = false;
}
