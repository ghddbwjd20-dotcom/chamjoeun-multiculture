"use server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { commerceData, refundEstimate } from "@/lib/commerce-schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
export async function requestRefund(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const p = z
    .object({ orderId: z.uuid(), reason: z.string().trim().min(5).max(1500) })
    .safeParse(Object.fromEntries(form));
  if (!p.success)
    return { error: "주문과 5자 이상의 환불 사유를 입력해 주세요." };
  const result = await transaction(async (db) => {
    const { rows } = await db.query(
      "SELECT o.*,c.commerce FROM orders o JOIN courses c ON c.id=o.course_id WHERE o.id=$1 AND o.user_id=$2 FOR UPDATE OF o",
      [p.data.orderId, user.id],
    );
    const o = rows[0];
    if (!o || o.status !== "paid")
      return { error: "본인의 결제 완료 주문만 환불 신청할 수 있습니다." };
    const [previous] = (
      await db.query("SELECT id FROM refund_requests WHERE order_id=$1", [o.id])
    ).rows;
    if (previous)
      return {
        error: "이미 신청한 주문입니다. 아래 처리 내역을 확인해 주세요.",
      };
    const [stats] = (
      await db.query(
        "SELECT count(*)::int total,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM lesson_starts w WHERE w.lesson_id=l.id AND w.user_id=$2) OR EXISTS(SELECT 1 FROM lesson_progress p WHERE p.lesson_id=l.id AND p.user_id=$2 AND (p.watched_seconds>0 OR p.last_position>0)))::int started FROM lessons l WHERE l.course_id=$1",
        [o.course_id, user.id],
      )
    ).rows;
    const total = Math.max(
      stats.total,
      commerceData(o.consent_snapshot?.course?.commerce ?? o.commerce)
        .plannedLessons,
    );
    const estimate = refundEstimate(o.amount, stats.started, total);
    await db.query(
      "INSERT INTO refund_requests(order_id,user_id,reason,started_lessons,total_lessons,estimated_amount) VALUES($1,$2,$3,$4,$5,$6)",
      [o.id, user.id, p.data.reason, stats.started, total, estimate],
    );
    await db.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'회원 환불 신청',$2)",
      [user.id, o.id],
    );
    return {
      success:
        "환불 신청을 접수했습니다. 기관에서 확인 후 3영업일 이내에 처리·안내합니다. 예상 금액은 아래에서 확인할 수 있습니다.",
    };
  });
  revalidatePath("/mypage/refunds");
  revalidatePath("/admin/payments");
  // The order leaves the request form once it is filed, so show the
  // confirmation on the page itself rather than inside the form.
  if (result.success) redirect("/mypage/refunds?requested=1");
  return result;
}
