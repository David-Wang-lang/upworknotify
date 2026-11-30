import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { ensureAdmin } from "@/lib/passwords";
import { closeDb, getDb } from "@/db";
import { countUsers } from "@/db/repositories/users";

const ENV_PATH = path.resolve(process.cwd(), ".env");

const DEFAULTS: Record<string, string> = {
  NODE_ENV: "development",
  APP_URL: "http://localhost:3000",
  APP_PORT: "3000",
  DATABASE_PATH: "./data/app.db",
  WEBHOOK_PUBLIC_URL: "",
  HEARTBEAT_DELAYED_AFTER_MS: "180000",
  HEARTBEAT_OFFLINE_AFTER_MS: "600000",
  WORKER_HEARTBEAT_INTERVAL_MS: "10000",
  OUTBOX_POLL_INTERVAL_MS: "500",
  MAX_DELIVERY_ATTEMPTS: "5",
  LOG_LEVEL: "info",
  LOG_RETENTION_DAYS: "30",
  NOTIFICATION_RETENTION_DAYS: "90",
  PREVIEW_RETENTION_DAYS: "30",
};

function readEnvFile() {
  if (!fs.existsSync(ENV_PATH)) return "";
  return fs.readFileSync(ENV_PATH, "utf8");
}

function upsertEnv(key: string, value: string) {
  const text = readEnvFile();
  const lines = text.length ? text.split("\n") : [];
  let found = false;
  const next = lines.map((line) => {
    if (line.startsWith(`${key}=`) || line.startsWith(`${key} =`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) next.push(`${key}=${value}`);
  fs.writeFileSync(ENV_PATH, `${next.filter((line, index, all) => line !== "" || index < all.length - 1).join("\n").replace(/\n*$/, "\n")}`);
  process.env[key] = value;
}

function ensureEnv() {
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (!process.env[key]) upsertEnv(key, value);
  }
  if (!process.env.ENCRYPTION_KEY || process.env.ENCRYPTION_KEY.length < 32) {
    upsertEnv("ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  }
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    upsertEnv("SESSION_SECRET", randomBytes(32).toString("hex"));
  }
}

async function promptAdmin() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (username && password) return { username, password };
  if (!input.isTTY) {
    throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD, or run setup in a terminal.");
  }
  const rl = createInterface({ input, output });
  try {
    const enteredUser = (await rl.question("Administrator username: ")).trim();
    const enteredPassword = await rl.question("Administrator password (min 8 characters): ");
    if (!enteredUser || enteredPassword.length < 8) {
      throw new Error("Username is required and the password must be at least 8 characters.");
    }
    return { username: enteredUser, password: enteredPassword };
  } finally {
    rl.close();
  }
}

async function main() {
  ensureEnv();
  fs.mkdirSync(path.resolve(process.cwd(), "data"), { recursive: true });
  getDb();
  if (countUsers() === 0 || process.env.ADMIN_PASSWORD) {
    const admin = await promptAdmin();
    await ensureAdmin(admin.username, admin.password);
    console.log(`Administrator ready: ${admin.username}`);
  } else {
    console.log("Administrator already exists. Skipping credential prompt.");
  }
  closeDb();
  console.log("Setup complete. Start the app with npm run dev.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
