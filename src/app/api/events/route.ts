import { guard } from "@/lib/http";
import { getDashboardSnapshot } from "@/services/notifications/dashboard";

export async function GET(request: Request) {
  const auth = await guard(request);
  if ("response" in auth) return auth.response;

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        const snapshot = getDashboardSnapshot();
        const payload = {
          worker: snapshot.worker.status,
          active: snapshot.active,
          messagesToday: snapshot.messagesToday,
          latestNotificationAt: snapshot.latestNotificationAt,
          latestLogAt: snapshot.latestLogAt,
        };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      send();
      timer = setInterval(send, 2000);
      request.signal.addEventListener("abort", () => {
        if (timer) clearInterval(timer);
        controller.close();
      });
    },
    cancel() {
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
