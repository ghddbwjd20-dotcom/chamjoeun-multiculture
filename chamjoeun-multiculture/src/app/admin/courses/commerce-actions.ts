"use server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { commerceSchema } from "@/lib/commerce-schema";
import type { FormState } from "@/components/form";
import { revalidatePath } from "next/cache";
export async function saveCourseCommerce(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  const p = commerceSchema.safeParse({
    ...Object.fromEntries(form),
    saleEnabled: form.get("saleEnabled") === "on",
  });
  if (!id.success || !p.success)
    return { error: "상품 안내 내용을 확인해 주세요." };
  const [course] = await query("SELECT slug FROM courses WHERE id=$1", [
    id.data,
  ]);
  if (!course) return { error: "과정을 찾을 수 없습니다." };
  await transaction(async (c) => {
    await c.query("UPDATE courses SET commerce=$1 WHERE id=$2", [
      JSON.stringify(p.data),
      id.data,
    ]);
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'상품 제공·판매 설정 변경',$2)",
      [user.id, id.data],
    );
  });
  revalidatePath(`/admin/courses/${id.data}`);
  revalidatePath(`/courses/${course.slug}`);
  revalidatePath("/courses");
  return {
    success:
      "상품 정보를 저장했습니다. 판매 허용을 켜도 본강의와 결제 연결이 준비되지 않으면 결제를 차단합니다.",
  };
}
