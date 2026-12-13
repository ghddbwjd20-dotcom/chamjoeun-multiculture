import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { Pool } from "pg";
if (
  !process.env.DATABASE_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Local test database required");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/"))
      return next(
        pathToFileURL(resolve("src", specifier.slice(2) + ".ts")).href,
        context,
      );
    return next(specifier, context);
  },
});
test("payment approval is amount/owner/environment bound, idempotent, and partial cancellation revokes access", async () => {
  const db = new Pool({ connectionString: process.env.DATABASE_URL }),
    originalFetch = globalThis.fetch;
  const { confirmPayment, cancelPayment, reconcilePayment } =
    await import("../src/lib/payments.ts");
  const userId = randomUUID(),
    courseId = randomUUID(),
    orderId = randomUUID(),
    paymentKey = `test-${randomUUID()}`;
  process.env.TOSS_CLIENT_KEY = "test_ck_fixture";
  process.env.TOSS_SECRET_KEY = "test_sk_fixture";
  let calls = 0,
    badResponse = false,
    cancelled = 0;
  globalThis.fetch = async (input, init) => {
    assert.ok(
      String(input).startsWith("https://api.tosspayments.com/v1/payments"),
    );
    calls++;
    assert.ok(
      (init?.headers as Record<string, string>)["Idempotency-Key"] ||
        init?.method === "GET",
    );
    if (String(input).endsWith("/cancel")) {
      cancelled = JSON.parse(String(init?.body)).cancelAmount;
    }
    return Response.json({
      orderId,
      paymentKey,
      currency: badResponse ? "USD" : "KRW",
      totalAmount: 150000,
      balanceAmount: 150000 - cancelled,
      status: cancelled ? "PARTIAL_CANCELED" : "DONE",
      receipt: { url: "https://receipt.tosspayments.com/test" },
    });
  };
  try {
    await db.query(
      "INSERT INTO users(id,name,email,password_hash) VALUES($1,'PG integration test',$2,'not-a-login-hash')",
      [userId, `pg-${userId}@example.test`],
    );
    await db.query(
      "INSERT INTO courses(id,slug,title,category,summary,price,duration_days,status) VALUES($1,$2,'PG test','test','local only',150000,70,'published')",
      [courseId, `pg-${courseId}`],
    );
    await db.query(
      "INSERT INTO orders(id,user_id,course_id,amount,course_title,payment_mode) VALUES($1,$2,$3,150000,'PG test','test')",
      [orderId, userId, courseId],
    );
    await assert.rejects(confirmPayment(userId, orderId, paymentKey, 149999));
    await assert.rejects(
      confirmPayment(randomUUID(), orderId, paymentKey, 150000),
    );
    assert.equal(calls, 0);
    process.env.TOSS_SECRET_KEY = "live_sk_fixture";
    await assert.rejects(confirmPayment(userId, orderId, paymentKey, 150000));
    assert.equal(calls, 0);
    process.env.TOSS_SECRET_KEY = "test_sk_fixture";
    badResponse = true;
    await assert.rejects(confirmPayment(userId, orderId, paymentKey, 150000));
    assert.equal(
      (await db.query("SELECT status FROM orders WHERE id=$1", [orderId]))
        .rows[0].status,
      "pending",
    );
    assert.equal(
      (await db.query("SELECT id FROM enrollments WHERE user_id=$1", [userId]))
        .rowCount,
      0,
    );
    badResponse = false;
    await Promise.all([
      confirmPayment(userId, orderId, paymentKey, 150000),
      confirmPayment(userId, orderId, paymentKey, 150000),
    ]);
    assert.equal(
      (await db.query("SELECT id FROM enrollments WHERE user_id=$1", [userId]))
        .rowCount,
      1,
    );
    assert.equal(
      (
        await db.query("SELECT id FROM payment_events WHERE order_id=$1", [
          orderId,
        ])
      ).rowCount,
      1,
    );
    const before = calls;
    await confirmPayment(userId, orderId, paymentKey, 150000);
    assert.equal(calls, before);
    await assert.rejects(
      cancelPayment(orderId, userId, "local refund test", 150001),
    );
    await cancelPayment(orderId, userId, "local refund test", 145000);
    const order = (
      await db.query("SELECT status,refunded_amount FROM orders WHERE id=$1", [
        orderId,
      ])
    ).rows[0];
    assert.equal(order.status, "cancelled");
    assert.equal(order.refunded_amount, 145000);
    assert.equal(
      (
        await db.query("SELECT status FROM enrollments WHERE user_id=$1", [
          userId,
        ])
      ).rows[0].status,
      "cancelled",
    );
    const count = calls;
    await cancelPayment(orderId, userId, "duplicate request", 145000);
    assert.equal(calls, count);
    await reconcilePayment(orderId);
    assert.equal(
      (
        await db.query("SELECT refunded_amount FROM orders WHERE id=$1", [
          orderId,
        ])
      ).rows[0].refunded_amount,
      145000,
    );
  } finally {
    globalThis.fetch = originalFetch;
    await db.query("DELETE FROM audit_logs WHERE actor_id=$1", [userId]);
    await db.query("DELETE FROM payment_events WHERE order_id=$1", [orderId]);
    await db.query("DELETE FROM refunds WHERE order_id=$1", [orderId]);
    await db.query("DELETE FROM notifications WHERE user_id=$1", [userId]);
    await db.query("DELETE FROM delivery_jobs WHERE user_id=$1", [userId]);
    await db.query("DELETE FROM enrollments WHERE user_id=$1", [userId]);
    await db.query("DELETE FROM orders WHERE id=$1", [orderId]);
    await db.query("DELETE FROM courses WHERE id=$1", [courseId]);
    await db.query("DELETE FROM users WHERE id=$1", [userId]);
    await db.end();
    const { pool } = await import("../src/lib/db.ts");
    await pool().end();
  }
});
