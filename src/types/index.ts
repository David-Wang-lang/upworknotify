export type AccountHealth = "pending_setup" | "active" | "delayed" | "offline" | "error" | "disabled";

export type DeliveryStatus = "pending" | "processing" | "sent" | "retrying" | "failed";

export type ParsedUpworkEmail = {
  messageId: string;
  from: string;
  to: string;
  subject: string;
  clientName: string | null;
  projectTitle: string | null;
  greetedName: string | null;
  messagePreview: string | null;
  conversationUrl: string | null;
  receivedAt: string;
};

export type EmailFilter = {
  senderDomains: string[];
  subjectIncludes: string[];
};

export type PublicAccount = {
  id: string;
  profileName: string;
  gmailAddress: string;
  upworkProfileUrl: string | null;
  color: string | null;
  notes: string | null;
  telegramChannelId: string | null;
  enabled: boolean;
  healthStatus: AccountHealth;
  lastHeartbeatAt: string | null;
  lastNotificationAt: string | null;
  lastError: string | null;
  apiKeyPrefix: string | null;
  apiKeySet: boolean;
  createdAt: string;
  updatedAt: string;
};
