import { Pool } from "pg";
import { processDelivery, recoverDeliveries } from "../src/lib/delivery.ts";
import { sendingEnabled } from "../src/lib/delivery-policy.ts";
// Idle polling backs off so the serverless database (Neon) can suspend:
// 3s right after work, doubling up to WORKER_IDLE_MAX_SECONDS (default 600).
const idleMaxMs =
  Math.max(10, Number(process.env.WORKER_IDLE_MAX_SECONDS) || 600) * 1000;
let idleMs = 3000;
async function idleWait(worked: boolean, stopped: () => boolean) {
  idleMs = worked ? 3000 : Math.min(idleMaxMs, idleMs * 2);
  if (worked) return;
  const until = Date.now() + idleMs;
  while (!stopped() && Date.now() < until)
    await new Promise((resolve) => setTimeout(resolve, 1000));
}
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 10000,
});
if (!sendingEnabled()) {
  console.log(
    "외부 발송은 비활성 상태입니다. NOTIFICATION_SENDING_ENABLED 설정 후 실행하세요.",
  );
  await db.end();
} else {
  let stop = false;
  process.on("SIGINT", () => {
    stop = true;
  });
  process.on("SIGTERM", () => {
    stop = true;
  });
  let lastHeartbeat = 0;
  try {
    do {
      if (Date.now() - lastHeartbeat >= 30_000) {
        await recoverDeliveries(db);
        await db.query(
          "INSERT INTO worker_heartbeats(name,detail) VALUES('deliveries','running') ON CONFLICT(name) DO UPDATE SET last_run_at=now(),detail='running'",
        );
        lastHeartbeat = Date.now();
      }
      const worked = await processDelivery(db);
      if (process.argv.includes("--once")) break;
      await idleWait(worked, () => stop);
    } while (!stop);
  } finally {
    await db.end();
  }
}
