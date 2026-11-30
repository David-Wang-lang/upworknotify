import type { AccountRow } from "@/db/repositories/accounts";

export function resolveUpworkAccount(accounts: AccountRow[], gmailAddress: string) {
  const target = gmailAddress.trim().toLowerCase();
  return accounts.find((account) => account.gmailAddress.toLowerCase() === target) ?? null;
}

export function resolveConnectedAccount(account: AccountRow) {
  return {
    accountId: account.id,
    profileName: account.profileName,
    gmailAddress: account.gmailAddress,
  };
}
