import { getWorkerStatus } from "@/db/repositories/worker";
import { getDb } from "@/db";

export async function GET() {
  try {
    getDb();
    const worker = getWorkerStatus();
    return Response.json({
      ok: true,
      worker: worker.status,
      revision: process.env.APP_REVISION || "dev",
      timestamp: new Date().toISOString(),
    });
  } catch {
    return Response.json({ ok: false, worker: "offline", timestamp: new Date().toISOString() }, { status: 500 });
  }
}
