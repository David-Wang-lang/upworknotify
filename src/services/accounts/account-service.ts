import { randomUUID } from "node:crypto";
import { findAccount, findAccountByApiKey, insertAccount, listAccounts, toPublicAccount, updateAccount, deleteAccount } from "@/db/repositories/accounts";
import { isUniqueError } from "@/db/repositories/notifications";
import { generateApiKey } from "@/lib/api-key";
import { recordLog } from "@/lib/system-log";
import { nowIso } from "@/lib/time";

export class AccountError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function clean(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function listPublicAccounts() {
  return listAccounts()
    .sort((left, right) => left.profileName.localeCompare(right.profileName))
    .map(toPublicAccount);
}

export function getPublicAccount(id: string) {
  const account = findAccount(id);
  return account ? toPublicAccount(account) : null;
}

export function createManagedAccount(input: {
  profileName: string;
  gmailAddress: string;
  upworkProfileUrl?: string;
  color?: string;
  notes?: string;
  telegramChannelId?: string;
  enabled?: boolean;
}) {
  const timestamp = nowIso();
  const id = randomUUID();
  const apiKey = generateApiKey();
  const enabled = input.enabled ?? true;
  try {
    insertAccount({
      id,
      profileName: input.profileName.trim(),
      gmailAddress: input.gmailAddress.trim().toLowerCase(),
      upworkProfileUrl: clean(input.upworkProfileUrl),
      color: clean(input.color),
      notes: clean(input.notes),
      telegramChannelId: clean(input.telegramChannelId),
      enabled,
      apiKeyHash: apiKey.hash,
      apiKeyPrefix: apiKey.prefix,
      healthStatus: enabled ? "pending_setup" : "disabled",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  } catch (error) {
    if (isUniqueError(error)) throw new AccountError("That Gmail address is already connected.", 409);
    throw error;
  }
  recordLog({
    level: "info",
    service: "accounts",
    accountId: id,
    message: "Added an Upwork profile",
    metadata: { gmailAddress: input.gmailAddress.trim().toLowerCase() },
  });
  const created = findAccount(id);
  if (!created) throw new AccountError("Account was not saved.", 500);
  return { account: toPublicAccount(created), apiKey: apiKey.key };
}

export function updateManagedAccount(
  id: string,
  input: {
    profileName?: string;
    gmailAddress?: string;
    upworkProfileUrl?: string;
    color?: string;
    notes?: string;
    telegramChannelId?: string;
    enabled?: boolean;
  },
) {
  const existing = findAccount(id);
  if (!existing) throw new AccountError("Account not found.", 404);
  const enabled = input.enabled ?? existing.enabled;
  try {
    updateAccount(id, {
      profileName: input.profileName?.trim() ?? existing.profileName,
      gmailAddress: input.gmailAddress?.trim().toLowerCase() ?? existing.gmailAddress,
      upworkProfileUrl: input.upworkProfileUrl !== undefined ? clean(input.upworkProfileUrl) : existing.upworkProfileUrl,
      color: input.color !== undefined ? clean(input.color) : existing.color,
      notes: input.notes !== undefined ? clean(input.notes) : existing.notes,
      telegramChannelId:
        input.telegramChannelId !== undefined ? clean(input.telegramChannelId) : existing.telegramChannelId,
      enabled,
      healthStatus: enabled ? existing.healthStatus : "disabled",
    });
  } catch (error) {
    if (isUniqueError(error)) throw new AccountError("That Gmail address is already connected.", 409);
    throw error;
  }
  recordLog({ level: "info", service: "accounts", accountId: id, message: "Updated an Upwork profile" });
  const updated = findAccount(id);
  if (!updated) throw new AccountError("Account not found.", 404);
  return toPublicAccount(updated);
}

export function removeManagedAccount(id: string) {
  const existing = findAccount(id);
  if (!existing) throw new AccountError("Account not found.", 404);
  deleteAccount(id);
  recordLog({
    level: "info",
    service: "accounts",
    message: "Deleted an Upwork profile",
    metadata: { gmailAddress: existing.gmailAddress },
  });
}

export function rotateAccountApiKey(id: string) {
  const existing = findAccount(id);
  if (!existing) throw new AccountError("Account not found.", 404);
  const apiKey = generateApiKey();
  updateAccount(id, { apiKeyHash: apiKey.hash, apiKeyPrefix: apiKey.prefix, lastError: null });
  recordLog({ level: "info", service: "accounts", accountId: id, message: "Rotated the webhook API key" });
  const updated = findAccount(id);
  if (!updated) throw new AccountError("Account not found.", 404);
  return { account: toPublicAccount(updated), apiKey: apiKey.key };
}

export function accountForApiKey(token: string, accountId: string) {
  const account = findAccountByApiKey(token);
  if (!account || account.id !== accountId) return null;
  return account;
}
