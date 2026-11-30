import { ensureAdmin } from "@/lib/passwords";
import { closeDb, getDb } from "@/db";

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password || password.length < 8) {
    throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD (8+ characters).");
  }
  getDb();
  await ensureAdmin(username, password);
  closeDb();
  console.log(`Administrator saved: ${username}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
