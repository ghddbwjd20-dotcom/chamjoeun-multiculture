"use server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { cancelPayment, reconcilePayment } from "@/lib/payments";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/form";
import { query, transaction } from "@/lib/db";
export async function respondRefund(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({
      id: z.uuid(),
      status: z.enum(["reviewing", "rejected"]),
      response: z.string().trim().min(5).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success)
    return { error: "처리 상태와 5자 이상의 답변을 확인해 주세요." };
  const rows = await query(
    "UPDATE refund_requests SET status=$1,response=$2,updated_at=now() WHERE id=$3 AND status NOT IN ('completed') RETURNING order_id",
    [p.data.status, p.data.response, p.data.id],
  );
  if (!rows[0]) return { error: "완료된 신청은 수정할 수 없습니다." };
  await query(
    "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'환불 신청 답변',$2)",
    [user.id, p.data.id],
  );
  revalidatePath("/admin/payments");
  revalidatePath("/mypage/refunds");
  return {
    success: "환불 안내를 저장했습니다. 실제 카드 취소는 별도로 처리하세요.",
  };
}
export async function refundOrder(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const u = await requireAdmin();
  if (form.get("confirm") !== "on")
    return { error: "환불 금액과 수강권 종료를 확인해 주세요." };
  const p = z
    .object({ id: z.uuid(), reason: z.string().trim().min(5).max(200) })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "주문과 취소 사유를 확인해 주세요." };
  try {
    const amount = Number(form.get("amount"));
    if (!Number.isSafeInteger(amount) || amount < 1)
      return { error: "환불 금액을 원 단위로 입력해 주세요." };
    await cancelPayment(p.data.id, u.id, p.data.reason, amount);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "결제 결과 확인이 필요합니다.",
    };
  }
  revalidatePath("/admin/payments");
  revalidatePath("/mypage");
  revalidatePath("/mypage/refunds");
  return { success: "입력한 금액의 환불과 수강권한 종료를 반영했습니다." };
}
export async function reconcileOrder(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "주문을 확인해 주세요." };
  try {
    const status = await reconcilePayment(String(id));
    revalidatePath("/admin/payments");
    return { success: `PG 조회 결과: ${status}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "조회하지 못했습니다." };
  }
}
