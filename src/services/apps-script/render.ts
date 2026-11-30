import fs from "node:fs";
import path from "node:path";
import { getConfig } from "@/lib/config";

const TEMPLATE_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), "scripts/apps-script/UpworkNotify.gs");

export function setupInstructions() {
  return [
    "Open script.google.com while signed in to this profile's Gmail account.",
    "Create a project, replace the default file with the generated script, and save.",
    "Run checkSetup and approve Gmail plus permission to call the webhook.",
    "Run setup. It installs one trigger, about once a minute, and does not import older mail.",
    "Run testSample. It works even when this inbox has never received an Upwork email.",
    "Run testLatest after a real Upwork message arrives. Tests do not move the saved cursor.",
    "Leave the trigger installed. Each run reports a heartbeat, including runs with no new mail.",
  ];
}

export function renderAppsScript(input: { accountId: string; apiKey: string; webhookBaseUrl?: string }) {
  const webhookBaseUrl = (input.webhookBaseUrl || getConfig().webhookPublicUrl).replace(/\/$/, "");
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  const script = template
    .replaceAll("__WEBHOOK_BASE_URL__", JSON.stringify(webhookBaseUrl))
    .replaceAll("__ACCOUNT_ID__", JSON.stringify(input.accountId))
    .replaceAll("__API_KEY__", JSON.stringify(input.apiKey));
  return { script, webhookUrl: webhookBaseUrl, instructions: setupInstructions() };
}
