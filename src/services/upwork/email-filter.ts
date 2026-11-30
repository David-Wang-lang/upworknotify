import type { EmailFilter } from "@/types";

export const DEFAULT_FILTER: EmailFilter = {
  senderDomains: ["email.upwork.com"],
  subjectIncludes: ["message"],
};

export function addressDomain(address: string) {
  const email = address.trim().toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0] ?? "";
  return email.split("@")[1] ?? "";
}

export function isUpworkNotification(input: { from: string; subject: string }, filter: EmailFilter = DEFAULT_FILTER) {
  const domain = addressDomain(input.from);
  const domainOk = filter.senderDomains.some((allowed) => {
    const expected = allowed.trim().toLowerCase();
    return domain === expected || domain.endsWith(`.${expected}`);
  });
  const subject = input.subject.toLowerCase();
  const subjectOk = filter.subjectIncludes.some((token) => subject.includes(token.trim().toLowerCase()));
  return domainOk && subjectOk;
}
