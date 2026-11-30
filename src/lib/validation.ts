import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(3)
  .max(320)
  .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), "Enter a valid email address.");

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(80),
  password: z.string().min(1).max(200),
});

export const accountSchema = z.object({
  profileName: z.string().trim().min(1).max(120),
  gmailAddress: email,
  upworkProfileUrl: z.string().trim().max(500).optional().or(z.literal("")),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color such as #0f766e.")
    .optional()
    .or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  telegramChannelId: z.string().trim().max(120).optional().or(z.literal("")),
  enabled: z.boolean().optional(),
});

export const telegramSettingsSchema = z.object({
  botToken: z.string().min(20).max(200).optional().or(z.literal("")),
  channelId: z.string().trim().min(1).max(120),
});

const isoTime = z
  .string()
  .trim()
  .min(4)
  .max(40)
  .refine((value) => Number.isFinite(Date.parse(value)), "Enter a valid timestamp.");

export const webhookEmailSchema = z.object({
  accountId: z.string().uuid(),
  gmailMessageId: z.string().trim().min(1).max(200),
  sender: z.string().trim().min(1).max(500),
  recipient: z.string().trim().min(1).max(500),
  subject: z.string().max(1_000).optional().default(""),
  text: z.string().max(500_000).nullable().optional(),
  html: z.string().max(1_000_000).nullable().optional(),
  receivedAt: isoTime,
  detectedAt: isoTime.optional(),
  test: z.boolean().optional().default(false),
});

export const webhookHeartbeatSchema = z.object({
  accountId: z.string().uuid(),
  ok: z.boolean().optional().default(true),
  error: z.string().trim().max(300).nullable().optional(),
});

export const webhookCheckSchema = z.object({
  accountId: z.string().uuid(),
});

export const scriptRequestSchema = z.object({
  apiKey: z.string().trim().min(20).max(200),
});

export const settingsSchema = z.object({
  heartbeatDelayedAfterMs: z.number().int().min(60_000).max(1_800_000).optional(),
  heartbeatOfflineAfterMs: z.number().int().min(120_000).max(86_400_000).optional(),
  maxDeliveryAttempts: z.number().int().min(1).max(10).optional(),
  logRetentionDays: z.number().int().min(1).max(365).optional(),
  notificationRetentionDays: z.number().int().min(1).max(3650).optional(),
  previewRetentionDays: z.number().int().min(1).max(365).optional(),
  senderDomains: z.array(z.string().trim().min(3).max(120)).min(1).max(10).optional(),
  subjectIncludes: z.array(z.string().trim().min(2).max(40)).min(1).max(10).optional(),
  previewMaxChars: z.number().int().min(80).max(3_000).optional(),
  currentPassword: z.string().min(1).max(200).optional(),
  newPassword: z.string().min(8).max(200).optional(),
});

export function zodMessage(error: z.ZodError) {
  return error.issues.map((issue) => issue.message).join(" ");
}
