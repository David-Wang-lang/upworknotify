import fs from "node:fs";
import path from "node:path";
import { closeDb, getSqlite } from "@/db";

async function main() {
  const destination = path.resolve(process.cwd(), process.argv[2] || `data/backup-${Date.now()}.db`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const sqlite = getSqlite();
  await sqlite.backup(destination);
  closeDb();
  console.log(`Backup written to ${destination}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
