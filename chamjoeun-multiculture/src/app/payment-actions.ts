"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { paymentConfiguration, policyVersion } from "@/lib/commerce-schema";
import { courseSaleReadiness, canReviewTestCheckout } from "@/lib/commerce";
import { contactSettings } from "@/lib/site-settings";
export async function createCheckout(courseId: string, consent: unknown) {
  const user = await requireUser();
  if (!z.uuid().safeParse(courseId).success)
    return { error: "과정을 확인해 주세요." };
  const accepted = z
    .object({
      terms: z.literal(true),
      refund: z.literal(true),
      digital: z.literal(true),
      version: z.literal(policyVersion),
      amount: z.number().int().positive(),
    })
    .safeParse(consent);
  if (!accepted.success)
    return {
      error:
        "구매·환불 안내와 디지털콘텐츠 제공 안내를 확인하고 필수 항목에 동의해 주세요.",
    };
  const paymentConfig = paymentConfiguration();
  if (!paymentConfig.configured)
    return { error: "결제 서비스를 준비 중입니다. 기관에 문의해 주세요." };
  const [c] = await query(
    "SELECT * FROM courses WHERE id=$1 AND status='published' AND price>0",
    [courseId],
  );
  if (!c) return { error: "결제 가능한 과정이 아닙니다." };
  if (c.price !== accepted.data.amount)
    return { error: "수강료가 변경되었습니다. 주문서를 새로고침해 주세요." };
  const readiness = await courseSaleReadiness(c.id, c.commerce);
  if (!readiness.enabled && !(await canReviewTestCheckout(user)))
    return { error: readiness.reason };
  const seller = await contactSettings();
  if (
    !seller.businessNumber ||
    !seller.refundPolicy ||
    !seller.salesRegistration ||
    !seller.representative
  )
    return { error: "판매자 정보 확인이 필요합니다. 기관에 문의해 주세요." };
  const [existing] = await query(
    "SELECT id FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status IN ('active','completed')",
    [user.id, courseId],
  );
  if (existing)
    return { error: "이미 신청한 과정입니다. 재수강은 기관에 문의해 주세요." };
  const order = await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `checkout:${user.id}:${c.id}`,
    ]);
    const active = await db.query(
      "SELECT id FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status IN ('active','completed')",
      [user.id, c.id],
    );
    if (active.rowCount)
      return { error: "이미 신청한 과정입니다. 나의 강의실을 확인해 주세요." };
    const unresolved = await db.query(
      "SELECT id FROM orders WHERE user_id=$1 AND course_id=$2 AND status IN ('pending','failed') AND payment_key IS NOT NULL LIMIT 1",
      [user.id, c.id],
    );
    if (unresolved.rowCount)
      return {
        error:
          "이미 승인 결과를 확인 중인 결제가 있습니다. 새로 결제하지 말고 결제 내역 또는 기관에 확인해 주세요.",
      };
    const previous = await db.query(
      "SELECT id FROM orders WHERE user_id=$1 AND course_id=$2 AND amount=$3 AND payment_mode=$4 AND status='pending' AND created_at>now()-interval '30 minutes' ORDER BY created_at DESC LIMIT 1",
      [user.id, c.id, c.price, paymentConfig.mode],
    );
    if (previous.rows[0]) return previous.rows[0];
    const r = await db.query(
      "INSERT INTO orders(user_id,course_id,amount,course_title,consent_snapshot,payment_mode) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
      [
        user.id,
        c.id,
        c.price,
        c.title,
        JSON.stringify({
          ...accepted.data,
          at: new Date().toISOString(),
          course: {
            title: c.title,
            durationDays: c.duration_days,
            commerce: c.commerce,
          },
          seller: {
            name: seller.legalName || seller.name,
            businessNumber: seller.businessNumber,
          },
          refundPolicy: seller.refundPolicy,
        }),
        paymentConfig.mode,
      ],
    );
    return r.rows[0];
  });
  if ("error" in order) return { error: String(order.error) };
  return {
    orderId: order.id as string,
    amount: c.price as number,
    title: (c.title as string).slice(0, 100),
    customerKey: user.id,
    email: user.email,
    name: user.name,
    base: process.env.APP_URL ?? "http://127.0.0.1:3000",
    clientKey: paymentConfig.clientKey,
  };
}
