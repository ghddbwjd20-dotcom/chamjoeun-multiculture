"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import type { FormState } from "@/components/form";
import { safeImage } from "@/lib/site-editor-schema";
export async function saveContact(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const u = await requireAdmin();
  const p = z
    .object({
      name: z.string().min(2).max(60),
      phone: z
        .string()
        .trim()
        .regex(/^\+?[\d ()-]{8,24}$/)
        .refine((value) => value.replace(/\D/g, "").length >= 8),
      email: z.email(),
      mobile: z
        .string()
        .trim()
        .regex(/^(?:\+?[\d ()-]{8,24})?$/)
        .optional(),
      address: z.string().min(5).max(200),
      privacyOfficer: z.string().min(2).max(30),
      representative: z.string().trim().max(60).optional(),
      legalName: z.string().trim().max(100).optional(),
      businessNumber: z
        .string()
        .trim()
        .regex(/^(?:[0-9]{10}|[0-9]{3}-[0-9]{2}-[0-9]{5})?$/)
        .transform((value) =>
          value.replace(/^([0-9]{3})([0-9]{2})([0-9]{5})$/, "$1-$2-$3"),
        )
        .optional(),
      salesRegistration: z.string().trim().max(80).optional(),
      refundPolicy: z.string().trim().max(6000).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "기관 기본정보를 확인해 주세요." };
  await transaction(async (c) => {
    await c.query(
      "INSERT INTO site_settings(key,value) VALUES('contact',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()",
      [JSON.stringify(p.data)],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action) VALUES($1,'기관 기본정보 변경')",
      [u.id],
    );
  });
  revalidatePath("/", "layout");
  return { success: "기관 기본정보를 저장했습니다." };
}
const promotionSchema = z.object({
  kind: z.enum(["banner", "popup"]),
  title: z.string().trim().min(2).max(100),
  body: z.string().max(1000),
  href: z.string().regex(/^\/(?!\/)[a-zA-Z0-9/?=&%#_.-]*$/),
  starts_at: z.string().min(10),
  ends_at: z.string().min(10),
  image: z
    .string()
    .trim()
    .refine((v) => !v || safeImage(v))
    .optional(),
});
function parsePromotion(form: FormData) {
  const p = promotionSchema.safeParse(Object.fromEntries(form));
  if (!p.success)
    return { error: "노출 내용, 내부 연결 주소와 이미지를 확인해 주세요." };
  const d = p.data;
  const start = new Date(`${d.starts_at}+09:00`),
    end = new Date(`${d.ends_at}+09:00`);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start)
    return { error: "한국시간 기준 시작·종료 일시를 확인해 주세요." };
  return {
    values: [
      d.kind,
      d.title,
      d.body,
      d.href,
      start,
      end,
      form.get("active") === "on",
      d.image ?? "",
    ],
  };
}
export async function savePromotion(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const u = await requireAdmin();
  const parsed = parsePromotion(form);
  if (!parsed.values) return { error: parsed.error };
  await transaction(async (c) => {
    const r = await c.query(
      "INSERT INTO site_promotions(kind,title,body,href,starts_at,ends_at,active,image) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
      parsed.values,
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'배너·팝업 등록',$2)",
      [u.id, r.rows[0].id],
    );
  });
  revalidatePath("/", "layout");
  return { success: "배너·팝업을 등록했습니다." };
}
export async function updatePromotion(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const u = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "항목을 확인해 주세요." };
  const parsed = parsePromotion(form);
  if (!parsed.values) return { error: parsed.error };
  const updated = await transaction(async (c) => {
    const r = await c.query(
      "UPDATE site_promotions SET kind=$2,title=$3,body=$4,href=$5,starts_at=$6,ends_at=$7,active=$8,image=$9 WHERE id=$1",
      [id, ...parsed.values],
    );
    if (!r.rowCount) return false;
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'배너·팝업 수정',$2)",
      [u.id, id],
    );
    return true;
  });
  if (!updated) return { error: "이미 삭제된 항목입니다." };
  revalidatePath("/", "layout");
  return { success: "배너·팝업을 수정했습니다." };
}
export async function hidePromotion(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return setPromotionActive(form, false);
}
export async function showPromotion(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  return setPromotionActive(form, true);
}
async function setPromotionActive(
  form: FormData,
  active: boolean,
): Promise<FormState> {
  const u = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "항목을 확인해 주세요." };
  await transaction(async (c) => {
    await c.query("UPDATE site_promotions SET active=$2 WHERE id=$1", [
      id,
      active,
    ]);
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,$2,$3)",
      [u.id, active ? "배너·팝업 다시 노출" : "배너·팝업 노출 중지", id],
    );
  });
  revalidatePath("/", "layout");
  return {
    success: active
      ? "다시 노출하도록 켰습니다. 노출 기간 안에서만 보입니다."
      : "노출을 중지했습니다.",
  };
}
export async function deletePromotion(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const u = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "항목을 확인해 주세요." };
  if (form.get("confirm") !== "on")
    return { error: "삭제 확인에 체크해 주세요." };
  await transaction(async (c) => {
    const r = await c.query(
      "DELETE FROM site_promotions WHERE id=$1 RETURNING title",
      [id],
    );
    if (r.rowCount)
      await c.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'배너·팝업 삭제',$2)",
        [u.id, id],
      );
  });
  revalidatePath("/", "layout");
  return { success: "배너·팝업을 삭제했습니다." };
}
