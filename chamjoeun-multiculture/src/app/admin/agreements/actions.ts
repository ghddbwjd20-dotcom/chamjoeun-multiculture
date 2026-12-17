"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import type { FormState } from "@/components/form";
import { formatAgreementDate } from "@/lib/agreements";

const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const agreementSchema = z.object({
  partner_name: z.string().trim().min(2).max(100),
  signed_on: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/),
  parties: z
    .string()
    .transform(lines)
    .pipe(z.array(z.string().max(100)).min(1).max(10)),
  review_status: z.enum(["reviewed", "needs_review"]),
  review_note: z.string().trim().max(2000).default(""),
});

function agreementPostBody(
  partner: string,
  signedOn: string,
  parties: string[],
  scope: string[],
) {
  return [
    `${partner} 관련 협약서에 기록된 협력 내용입니다.`,
    `협약일: ${formatAgreementDate(signedOn)}`,
    `협약 당사자: ${parties.join(" / ")}`,
    ...(scope.length
      ? [
          "협약서 주요 내용\n" +
            scope.map((item, index) => `${index + 1}. ${item}`).join("\n"),
        ]
      : []),
  ].join("\n\n");
}

export async function createAgreement(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const title = z.string().trim().min(2).max(200).safeParse(form.get("title"));
  const parsed = agreementSchema.safeParse({
    partner_name: form.get("partner_name"),
    signed_on: form.get("signed_on"),
    parties: form.get("parties") ?? "",
    review_status: form.get("review_status"),
    review_note: form.get("review_note") ?? "",
  });
  if (!title.success || !parsed.success)
    return {
      error:
        "협약명, 협약 기관, 협약일(예: 2026-03 또는 2026-03-15), 협약 당사자를 확인해 주세요.",
    };
  const d = parsed.data;
  const scope = lines(String(form.get("scope") ?? "")).slice(0, 20);
  const published = form.get("published") === "on";
  await transaction(async (c) => {
    const post = (
      await c.query(
        "INSERT INTO posts(title,category,body,published) VALUES($1,'업무협약',$2,$3) RETURNING id",
        [
          title.data,
          agreementPostBody(d.partner_name, d.signed_on, d.parties, scope),
          published,
        ],
      )
    ).rows[0];
    const agreement = (
      await c.query(
        "INSERT INTO agreements(source_key,post_id,partner_name,signed_on,parties,review_status,review_note) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
        [
          `admin-${randomUUID()}`,
          post.id,
          d.partner_name,
          d.signed_on,
          JSON.stringify(d.parties),
          d.review_status,
          d.review_note,
        ],
      )
    ).rows[0];
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'업무협약 등록',$2,$3)",
      [user.id, agreement.id, JSON.stringify({ title: title.data })],
    );
  });
  revalidatePath("/admin/agreements");
  revalidatePath("/news");
  return {
    success:
      "업무협약을 등록했습니다. 목록에서 협약명을 눌러 원본 파일을 추가해 주세요.",
  };
}

export async function updateAgreement(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  const parsed = agreementSchema.safeParse({
    partner_name: form.get("partner_name"),
    signed_on: form.get("signed_on"),
    parties: form.get("parties") ?? "",
    review_status: form.get("review_status"),
    review_note: form.get("review_note") ?? "",
  });
  if (!z.uuid().safeParse(id).success || !parsed.success)
    return {
      error:
        "협약 기관, 협약일(예: 2026-03 또는 2026-03-15), 협약 당사자를 확인해 주세요.",
    };
  const d = parsed.data;
  const updated = await transaction(async (c) => {
    const r = await c.query(
      "UPDATE agreements SET partner_name=$2,signed_on=$3,parties=$4,review_status=$5,review_note=$6 WHERE id=$1",
      [
        id,
        d.partner_name,
        d.signed_on,
        JSON.stringify(d.parties),
        d.review_status,
        d.review_note,
      ],
    );
    if (!r.rowCount) return false;
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'업무협약 검수 정보 변경',$2)",
      [user.id, id],
    );
    return true;
  });
  if (!updated) return { error: "이미 삭제된 협약입니다." };
  revalidatePath("/admin/agreements");
  return { success: "협약 정보를 저장했습니다." };
}

export async function deleteAgreementDocument(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on")
    return { error: "삭제 확인란을 선택해 주세요." };
  await transaction(async (c) => {
    const r = await c.query(
      "DELETE FROM agreement_documents WHERE id=$1 RETURNING agreement_id,original_name",
      [id],
    );
    if (r.rowCount)
      await c.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'업무협약 파일 삭제',$2,$3)",
        [
          user.id,
          r.rows[0].agreement_id,
          JSON.stringify({ file: r.rows[0].original_name }),
        ],
      );
  });
  revalidatePath("/admin/agreements");
  return { success: "파일을 삭제했습니다." };
}

export async function deleteAgreement(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on")
    return { error: "삭제 확인란을 선택해 주세요." };
  const deleted = await transaction(async (c) => {
    const agreement = (
      await c.query(
        "DELETE FROM agreements WHERE id=$1 RETURNING post_id,partner_name",
        [id],
      )
    ).rows[0];
    if (!agreement) return false;
    // The public summary post moves to the archive, where it can be restored
    // or permanently deleted from the posts menu.
    await c.query(
      "UPDATE posts SET deleted_at=now(),published=false,updated_at=now() WHERE id=$1",
      [agreement.post_id],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'업무협약 삭제',$2,$3)",
      [user.id, id, JSON.stringify({ partner: agreement.partner_name })],
    );
    return true;
  });
  if (!deleted) return { error: "이미 삭제된 협약입니다." };
  revalidatePath("/admin/agreements");
  revalidatePath("/admin/posts");
  revalidatePath("/news");
  return {
    success: "협약과 원본 파일을 삭제하고 요약 글은 보관함으로 옮겼습니다.",
  };
}
