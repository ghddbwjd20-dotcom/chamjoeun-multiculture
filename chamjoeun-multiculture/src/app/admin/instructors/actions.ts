"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { safeImage } from "@/lib/site-editor-schema";
import type { FormState } from "@/components/form";

const schema = z.object({
  id: z.uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1).max(60),
  title: z.string().trim().max(100),
  bio: z.string().trim().max(3000),
  photo: z
    .string()
    .trim()
    .refine((v) => !v || safeImage(v)),
});

export async function saveInstructor(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "이름과 사진 주소를 확인해 주세요." };
  const d = p.data;
  const active = form.get("active") !== "off";
  await transaction(async (c) => {
    const r = d.id
      ? await c.query(
          "UPDATE instructors SET name=$1,title=$2,bio=$3,photo=$4,active=$5 WHERE id=$6 RETURNING id",
          [d.name, d.title, d.bio, d.photo, active, d.id],
        )
      : await c.query(
          "INSERT INTO instructors(name,title,bio,photo) VALUES($1,$2,$3,$4) RETURNING id",
          [d.name, d.title, d.bio, d.photo],
        );
    // Keep the plain-text name on linked courses in sync for lists and PDFs.
    await c.query("UPDATE courses SET instructor=$1 WHERE instructor_id=$2", [
      d.name,
      r.rows[0].id,
    ]);
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,$2,$3)",
      [admin.id, d.id ? "강사 수정" : "강사 등록", r.rows[0].id],
    );
  });
  revalidatePath("/admin/instructors");
  revalidatePath("/courses", "layout");
  return { success: "강사 정보를 저장했습니다." };
}

export async function deleteInstructor(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success || form.get("confirm") !== "on")
    return { error: "삭제 확인란을 선택해 주세요." };
  const removed = await transaction(async (c) => {
    // Linked courses lose the instructor profile and its name.
    const courses = await c.query(
      "UPDATE courses SET instructor='',instructor_id=NULL WHERE instructor_id=$1 RETURNING id",
      [id.data],
    );
    const r = await c.query(
      "DELETE FROM instructors WHERE id=$1 RETURNING name",
      [id.data],
    );
    if (!r.rows[0]) return null;
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'강사 삭제',$2,$3)",
      [
        admin.id,
        id.data,
        JSON.stringify({ name: r.rows[0].name, courses: courses.rowCount }),
      ],
    );
    return r.rows[0].name as string;
  });
  if (!removed) return { error: "이미 삭제된 강사입니다." };
  revalidatePath("/admin/instructors");
  revalidatePath("/courses", "layout");
  return { success: `${removed} 강사를 삭제했습니다.` };
}
