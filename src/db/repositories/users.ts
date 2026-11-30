import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { nowIso } from "@/lib/time";

export function findUserByUsername(username: string) {
  return getDb().select().from(users).where(eq(users.username, username)).get();
}

export function findUserById(id: string) {
  return getDb().select().from(users).where(eq(users.id, id)).get();
}

export function countUsers() {
  return getDb().select().from(users).all().length;
}

export function insertUser(input: { id: string; username: string; passwordHash: string }) {
  const timestamp = nowIso();
  getDb()
    .insert(users)
    .values({ ...input, createdAt: timestamp, updatedAt: timestamp })
    .run();
}

export function updateUserPassword(id: string, passwordHash: string) {
  getDb().update(users).set({ passwordHash, updatedAt: nowIso() }).where(eq(users.id, id)).run();
}
