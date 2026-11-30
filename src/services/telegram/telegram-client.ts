export type TelegramResult = {
  ok: boolean;
  status: number;
  description: string;
  messageId?: string;
  retryAfterSeconds?: number;
  permanent: boolean;
};

type TelegramBody = {
  ok?: boolean;
  description?: string;
  parameters?: { retry_after?: number };
  result?: { id?: number; username?: string; title?: string; message_id?: number };
};

function permanentFailure(status: number, description: string) {
  if (status === 401) return true;
  if (status === 400 || status === 403) {
    return /chat not found|bot was blocked|not enough rights|have no rights|unauthorized|forbidden|bot token is invalid|peer_id_invalid/i.test(
      description,
    );
  }
  return false;
}

async function telegram(token: string, method: string, body?: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let payload: TelegramBody = {};
  try {
    payload = (await response.json()) as TelegramBody;
  } catch {
    payload = { description: "Telegram returned a response that was not JSON." };
  }
  return { response, payload };
}

export async function sendTelegramMessage(token: string, chatId: string, text: string): Promise<TelegramResult> {
  try {
    const { response, payload } = await telegram(token, "sendMessage", {
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
    const description = payload.description || (payload.ok ? "OK" : "Telegram request failed.");
    return {
      ok: response.ok && payload.ok === true,
      status: response.status,
      description,
      messageId: payload.result?.message_id ? String(payload.result.message_id) : undefined,
      retryAfterSeconds: payload.parameters?.retry_after,
      permanent: permanentFailure(response.status, description),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      description: error instanceof Error ? error.message : "Network error",
      permanent: false,
    };
  }
}

export async function checkTelegramSetup(token: string, chatId: string) {
  try {
    const me = await telegram(token, "getMe");
    if (!me.response.ok || me.payload.ok !== true) {
      return { ok: false as const, error: me.payload.description || "Bot token was rejected." };
    }
    const chatUrl = new URL(`https://api.telegram.org/bot${token}/getChat`);
    chatUrl.searchParams.set("chat_id", chatId);
    const chatResponse = await fetch(chatUrl);
    const chat = (await chatResponse.json()) as TelegramBody;
    if (!chatResponse.ok || chat.ok !== true) {
      return { ok: false as const, error: chat.description || "Destination chat was rejected." };
    }
    return {
      ok: true as const,
      botUsername: me.payload.result?.username ?? null,
      chatTitle: chat.result?.title ?? chat.result?.username ?? chatId,
    };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Telegram check failed." };
  }
}
