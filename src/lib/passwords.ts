import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { findUserByUsername, insertUser, updateUserPassword } from "@/db/repositories/users";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export async function ensureAdmin(username: string, password: string) {
  const existing = findUserByUsername(username);
  const passwordHash = await hashPassword(password);
  if (existing) {
    updateUserPassword(existing.id, passwordHash);
    return existing.id;
  }
  const id = randomUUID();
  insertUser({ id, username, passwordHash });
  return id;
}
