import pino from "pino";
import { getConfig } from "@/lib/config";

export const logger = pino({
  level: getConfig().logLevel,
  redact: {
    paths: [
      "password",
      "appPassword",
      "token",
      "botToken",
      "apiKey",
      "authorization",
      "*.password",
      "*.appPassword",
      "*.token",
      "*.botToken",
      "*.apiKey",
      "*.authorization",
    ],
    censor: "[redacted]",
  },
});
