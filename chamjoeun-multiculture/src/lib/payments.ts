import { query, transaction } from "@/lib/db";
import { notifyMember } from "@/lib/delivery";
import { paymentConfiguration } from "@/lib/commerce-schema";
function authorization() {
  const secret = process.env.TOSS_SECRET_KEY;
  if (!secret) throw new Error("결제 연동 설정이 필요합니다.");
  return `Basic ${Buffer.from(`${secret}:`).toString("base64")}`;
}
async function toss(path: string, body?: unknown, key?: string) {
  const r = await fetch(`https://api.tosspayments.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: authorization(),
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  const result = await r.json();
  if (!r.ok)
    throw new Error(
      `결제 처리 확인이 필요합니다. (${result.code ?? r.status})`,
    );
  return result;
}
export async function confirmPayment(
  userId: string,
  orderId: string,
  paymentKey: string,
  amount: number,
) {
  const [order] = await query(
    "SELECT * FROM orders WHERE id=$1 AND user_id=$2",
    [orderId, userId],
  );
  if (!order || order.amount !== amount)
    throw new Error("주문 또는 결제금액을 확인할 수 없습니다.");
  if (order.status === "paid") return;
  if (order.payment_mode !== paymentConfiguration().mode)
    throw new Error("주문과 결제 환경이 일치하지 않습니다.");
  if (order.status === "cancelled") throw new Error("취소된 주문입니다.");
  if (order.payment_key && order.payment_key !== paymentKey)
    throw new Error("결제 정보가 일치하지 않습니다.");
  const bound = await query(
    "UPDATE orders SET payment_key=$1 WHERE id=$2 AND (payment_key IS NULL OR payment_key=$1) AND status IN ('pending','failed') RETURNING id",
    [paymentKey, orderId],
  );
  if (!bound.length)
    throw new Error(
      "처리 중인 결제 정보가 변경되었습니다. 결제내역을 확인해 주세요.",
    );
  const result = await toss(
    "/payments/confirm",
    { paymentKey, orderId, amount },
    `confirm-${orderId}`,
  );
  if (
    result.orderId !== orderId ||
    result.paymentKey !== paymentKey ||
    result.currency !== "KRW" ||
    result.totalAmount !== amount ||
    result.status !== "DONE"
  )
    throw new Error("결제 승인 정보가 일치하지 않습니다.");
  await grantPaidOrder(orderId, paymentKey, amount);
  if (
    typeof result.receipt?.url === "string" &&
    /^https:\/\//.test(result.receipt.url)
  )
    await query("UPDATE orders SET receipt_url=$1 WHERE id=$2", [
      result.receipt.url,
      orderId,
    ]);
}
async function grantPaidOrder(
  orderId: string,
  paymentKey: string,
  amount: number,
) {
  await transaction(async (c) => {
    const [identity] = (
      await c.query("SELECT user_id,course_id FROM orders WHERE id=$1", [
        orderId,
      ])
    ).rows;
    if (!identity) throw new Error("주문을 찾을 수 없습니다.");
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `checkout:${identity.user_id}:${identity.course_id}`,
    ]);
    const r = await c.query(
      "SELECT o.*,c.duration_days FROM orders o JOIN courses c ON c.id=o.course_id WHERE o.id=$1 FOR UPDATE OF o",
      [orderId],
    );
    const order = r.rows[0];
    if (!order || order.amount !== amount || order.status === "cancelled")
      throw new Error("주문 정보가 일치하지 않습니다.");
    if (order.status === "paid") return;
    await c.query(
      "UPDATE orders SET status='paid',paid_at=now(),payment_key=$1 WHERE id=$2",
      [paymentKey, orderId],
    );
    await c.query(
      "INSERT INTO enrollments(user_id,course_id,expires_at) VALUES($1,$2,now()+($3*interval '1 day')) ON CONFLICT(user_id,course_id) DO UPDATE SET status='active',enrolled_at=now(),expires_at=EXCLUDED.expires_at,completed_at=NULL WHERE enrollments.status='cancelled'",
      [order.user_id, order.course_id, order.duration_days],
    );
    await c.query(
      "INSERT INTO payment_events(id,order_id,type,payload) VALUES($1,$2,'approved',$3) ON CONFLICT DO NOTHING",
      [`approved:${paymentKey}`, orderId, JSON.stringify({ amount })],
    );
    await notifyMember(
      c,
      order.user_id,
      "결제 완료",
      "결제가 확인되어 수강권한이 부여되었습니다.",
      "/classroom",
      `payment:${orderId}`,
      "payment",
    );
  });
}
export async function reconcilePayment(orderId: string) {
  const [o] = await query("SELECT * FROM orders WHERE id=$1", [orderId]);
  if (!o?.payment_key) throw new Error("결제키가 아직 접수되지 않았습니다.");
  if (o.payment_mode !== paymentConfiguration().mode)
    throw new Error("주문과 결제 환경이 일치하지 않습니다.");
  const result = await toss(`/payments/${encodeURIComponent(o.payment_key)}`);
  if (result.orderId !== orderId || result.totalAmount !== o.amount)
    throw new Error("조회된 결제 정보가 일치하지 않습니다.");
  if (result.status === "DONE")
    await grantPaidOrder(orderId, o.payment_key, o.amount);
  else if (["CANCELED", "PARTIAL_CANCELED"].includes(result.status))
    await transaction(async (c) => {
      const refunded = o.amount - Number(result.balanceAmount);
      if (
        !Number.isSafeInteger(refunded) ||
        refunded < 0 ||
        refunded > o.amount
      )
        throw new Error("환불 금액을 확인할 수 없습니다.");
      await c.query(
        "UPDATE orders SET status='cancelled',refunded_amount=$2 WHERE id=$1",
        [orderId, refunded],
      );
      await c.query(
        "UPDATE refund_requests SET status='completed',response=$2,updated_at=now() WHERE order_id=$1",
        [orderId, `PG에서 ${refunded.toLocaleString()}원 환불을 확인했습니다.`],
      );
      await c.query("UPDATE refunds SET status='completed' WHERE order_id=$1", [
        orderId,
      ]);
      await c.query(
        "UPDATE enrollments SET status='cancelled' WHERE user_id=$1 AND course_id=$2",
        [o.user_id, o.course_id],
      );
    });
  return result.status as string;
}
export async function cancelPayment(
  orderId: string,
  actorId: string,
  reason: string,
  amount?: number,
) {
  const [o] = await query("SELECT * FROM orders WHERE id=$1", [orderId]);
  if (o?.status === "cancelled") return;
  if (!o || o.status !== "paid" || !o.payment_key)
    throw new Error("승인 완료된 결제만 전체취소할 수 있습니다.");
  if (o.payment_mode !== paymentConfiguration().mode)
    throw new Error("주문과 결제 환경이 일치하지 않습니다.");
  const cancelAmount = amount ?? o.amount;
  if (
    !Number.isSafeInteger(cancelAmount) ||
    cancelAmount < 1 ||
    cancelAmount > o.amount - o.refunded_amount
  )
    throw new Error("환불 가능한 잔액을 확인해 주세요.");
  const current = await toss(`/payments/${encodeURIComponent(o.payment_key)}`);
  if (current.method === "휴대폰") {
    if (cancelAmount !== o.amount - o.refunded_amount)
      throw new Error(
        "휴대폰 결제는 부분 환불을 할 수 없습니다. 전액 취소하거나 차액은 기관이 별도로 환불해 주세요.",
      );
    const month = (value: string | Date) =>
      new Date(new Date(value).getTime() + 9 * 3600 * 1000)
        .toISOString()
        .slice(0, 7);
    if (current.approvedAt && month(current.approvedAt) !== month(new Date()))
      throw new Error(
        "휴대폰 결제는 결제한 달에만 취소할 수 있습니다. 기관이 계좌 등으로 별도 환불해 주세요.",
      );
  }
  await query(
    "INSERT INTO refunds(order_id,reason,requested_by,amount) VALUES($1,$2,$3,$4) ON CONFLICT(order_id) DO NOTHING",
    [orderId, reason, actorId, cancelAmount],
  );
  const [refund] = await query("SELECT * FROM refunds WHERE order_id=$1", [
    orderId,
  ]);
  if (refund.amount !== cancelAmount)
    throw new Error(
      "기존 환불 시도와 금액이 다릅니다. PG 상태를 조회한 뒤 기관에 확인해 주세요.",
    );
  const result = await toss(
    `/payments/${encodeURIComponent(o.payment_key)}/cancel`,
    { cancelReason: refund.reason, cancelAmount },
    `refund-${refund.id}`,
  );
  if (
    !["CANCELED", "PARTIAL_CANCELED"].includes(result.status) ||
    result.orderId !== orderId ||
    result.totalAmount !== o.amount ||
    result.balanceAmount !== o.amount - o.refunded_amount - cancelAmount
  )
    throw new Error("전체취소 결과를 확인해야 합니다.");
  await transaction(async (c) => {
    await c.query(
      "UPDATE orders SET status='cancelled',refunded_amount=$2 WHERE id=$1",
      [orderId, o.refunded_amount + cancelAmount],
    );
    await c.query("UPDATE refunds SET status='completed' WHERE order_id=$1", [
      orderId,
    ]);
    await c.query(
      "UPDATE refund_requests SET status='completed',response=$2,updated_at=now() WHERE order_id=$1",
      [
        orderId,
        `${cancelAmount.toLocaleString()}원 환불을 처리했습니다. 카드사·통신사 반영에는 추가 시간이 걸릴 수 있습니다.`,
      ],
    );
    await c.query(
      "UPDATE enrollments SET status='cancelled' WHERE user_id=$1 AND course_id=$2",
      [o.user_id, o.course_id],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'결제 환불',$2,$3)",
      [actorId, orderId, JSON.stringify({ reason, amount: cancelAmount })],
    );
    await c.query(
      "INSERT INTO notifications(user_id,title,body,href) VALUES($1,'환불 처리 완료',$2,'/mypage')",
      [
        o.user_id,
        `${cancelAmount.toLocaleString()}원 환불이 확인되어 해당 과정의 수강권한이 종료되었습니다.`,
      ],
    );
  });
}
