"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { notifyMember, queueDelivery } from "@/lib/delivery";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import type { FormState } from "@/components/form";
import { safeImage } from "@/lib/site-editor-schema";
const courseSchema = z.object({
  title: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(100),
  category: z.string().min(1).max(60),
  summary: z.string().trim().min(5).max(300),
  description: z.string().max(10000),
  instructor: z.string().max(60),
  instructor_id: z.uuid().or(z.literal("")).optional(),
  image: z
    .string()
    .trim()
    .refine((v) => !v || safeImage(v))
    .optional(),
  price: z.coerce.number().int().min(0).max(10000000),
  duration_days: z.coerce.number().int().min(1).max(3650),
  completion_threshold: z.coerce.number().int().min(1).max(100),
  status: z.enum(["draft", "published", "archived"]),
});
export async function saveCourse(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const fields = Object.fromEntries(form);
  if (!fields.slug && !fields.id) fields.slug = `course-${randomUUID()}`;
  const p = courseSchema.safeParse(fields);
  if (!p.success)
    return {
      error:
        "입력값을 확인해 주세요. 주소는 영문 소문자·숫자·하이픈만 사용할 수 있습니다.",
    };
  const d = p.data;
  const id = form.get("id");
  if (id && !z.uuid().safeParse(id).success)
    return { error: "과정 ID가 올바르지 않습니다." };
  const instructorId = d.instructor_id || null;
  if (instructorId) {
    const [instructor] = await query(
      "SELECT name FROM instructors WHERE id=$1",
      [instructorId],
    );
    if (!instructor) return { error: "선택한 강사를 찾을 수 없습니다." };
    d.instructor = instructor.name;
  }
  let entityId = id;
  try {
    await transaction(async (c) => {
      if (id) {
        const r = await c.query(
          "UPDATE courses SET title=$1,slug=$2,category=$3,summary=$4,description=$5,instructor=$6,price=$7,duration_days=$8,completion_threshold=$9,status=$10,instructor_id=$12,image=$13 WHERE id=$11 RETURNING id",
          [
            d.title,
            d.slug,
            d.category,
            d.summary,
            d.description,
            d.instructor,
            d.price,
            d.duration_days,
            d.completion_threshold,
            d.status,
            id,
            instructorId,
            d.image ?? "",
          ],
        );
        if (!r.rows[0]) throw new Error("Course not found");
      } else {
        const r = await c.query(
          "INSERT INTO courses(title,slug,category,summary,description,instructor,price,duration_days,completion_threshold,status,instructor_id,image) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id",
          [
            d.title,
            d.slug,
            d.category,
            d.summary,
            d.description,
            d.instructor,
            d.price,
            d.duration_days,
            d.completion_threshold,
            d.status,
            instructorId,
            d.image ?? "",
          ],
        );
        entityId = r.rows[0].id;
      }
      await c.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,$2,$3)",
        [user.id, id ? "과정 수정" : "과정 생성", entityId],
      );
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      return { error: "이미 사용 중인 과정 주소입니다." };
    throw e;
  }
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
  if (!id) redirect(`/admin/courses/${entityId}#lessons`);
  return { success: "교육과정을 저장했습니다." };
}
export async function deleteDraftCourse(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on") {
    return { error: "과정 삭제를 확인해 주세요." };
  }
  try {
    const deleted = await transaction(async (client) => {
      const course = await client.query(
        "SELECT id FROM courses WHERE id=$1 AND status='draft' FOR UPDATE",
        [id],
      );
      if (!course.rowCount) return false;
      const result = await client.query(
        "DELETE FROM courses WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM lessons WHERE course_id=$1) RETURNING id",
        [id],
      );
      if (!result.rowCount) return false;
      await client.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'작성 중 과정 삭제',$2)",
        [user.id, id],
      );
      return true;
    });
    if (!deleted)
      return { error: "차시가 없는 작성 중 과정만 삭제할 수 있습니다." };
  } catch (error) {
    if ((error as { code?: string }).code === "23503")
      return {
        error: "수강·결제·발급 기록이 있는 과정은 보관으로 관리해 주세요.",
      };
    throw error;
  }
  revalidatePath("/admin/courses");
  redirect("/admin/courses");
}

export async function addLesson(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({
      course_id: z.uuid(),
      title: z.string().trim().min(2).max(150),
      position: z.coerce.number().int().min(1).max(1000),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "차시 정보를 확인해 주세요." };
  const d = p.data;
  try {
    await transaction(async (c) => {
      const r = await c.query(
        "INSERT INTO lessons(course_id,title,position,duration_seconds) VALUES($1,$2,$3,0) RETURNING id",
        [d.course_id, d.title, d.position],
      );
      await c.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'차시 생성',$2)",
        [user.id, r.rows[0].id],
      );
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      return { error: "같은 순서의 차시가 이미 있습니다." };
    throw e;
  }
  revalidatePath("/admin/courses");
  return {
    success: "차시를 추가했습니다. 아래 목록에서 영상을 등록하세요.",
  };
}
export async function updateLesson(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const parsed = z
    .object({
      id: z.uuid(),
      title: z.string().trim().min(2).max(150),
      position: z.coerce.number().int().min(1).max(1000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "차시명과 순서를 확인해 주세요." };
  const { id, title, position } = parsed.data;
  try {
    const result = await transaction(async (client) => {
      const updated = await client.query(
        "UPDATE lessons SET title=$2, position=$3 WHERE id=$1 RETURNING course_id",
        [id, title, position],
      );
      if (!updated.rowCount) return null;
      await client.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'차시 수정',$2)",
        [user.id, id],
      );
      return updated.rows[0].course_id;
    });
    if (!result) return { error: "차시를 찾을 수 없습니다." };
    revalidatePath(`/admin/courses/${result}`);
    revalidatePath("/courses/[slug]", "page");
    return { success: "차시를 수정했습니다." };
  } catch (error) {
    if ((error as { code?: string }).code === "23505")
      return { error: "이미 사용 중인 차시 순서입니다." };
    throw error;
  }
}

export async function deleteLesson(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on")
    return { error: "차시 삭제에 동의해 주세요." };
  try {
    const courseId = await transaction(async (client) => {
      const deleted = await client.query(
        "DELETE FROM lessons WHERE id=$1 AND video_key IS NULL RETURNING course_id",
        [id],
      );
      if (!deleted.rowCount) return null;
      await client.query(
        "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'차시 삭제',$2)",
        [user.id, id],
      );
      return deleted.rows[0].course_id;
    });
    if (!courseId)
      return {
        error:
          "연결된 영상을 먼저 제거하거나 차시가 남아 있는지 확인해 주세요.",
      };
    revalidatePath(`/admin/courses/${courseId}`);
    revalidatePath("/courses/[slug]", "page");
    return { success: "차시를 삭제했습니다." };
  } catch (error) {
    if ((error as { code?: string }).code === "23503")
      return {
        error:
          "학습 기록 또는 영상 작업 이력이 있는 차시입니다. 기록을 보존하려면 과정을 보관 상태로 바꿔 주세요.",
      };
    throw error;
  }
}

export async function answerInquiry(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), answer: z.string().trim().min(5).max(5000) })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "5자 이상의 답변을 입력해 주세요." };
  const emailRequested = form.get("emailReply") === "on";
  await transaction(async (c) => {
    const updated = await c.query(
      "UPDATE inquiries SET answer=$1,status='answered',answered_by=$2,answered_at=now() WHERE id=$3 RETURNING user_id,email",
      [p.data.answer, user.id, p.data.id],
    );
    if (!updated.rows[0]) throw new Error("문의를 찾을 수 없습니다.");
    if (updated.rows[0].user_id) {
      await c.query(
        "INSERT INTO notifications(user_id,title,body,href) VALUES($1,$2,$3,$4)",
        [
          updated.rows[0].user_id,
          "문의에 답변이 등록되었습니다.",
          "내 문의에서 기관의 답변을 확인해 주세요.",
          "/mypage/inquiries",
        ],
      );
    }
    if (emailRequested && z.email().safeParse(updated.rows[0].email).success) {
      await queueDelivery(c, {
        userId: updated.rows[0].user_id,
        recipient: updated.rows[0].email,
        subject: "참조은다문화 문의 답변",
        body: p.data.answer,
      });
    }
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'문의 답변 기록',$2)",
      [user.id, p.data.id],
    );
  });
  revalidatePath("/admin/inquiries");
  revalidatePath("/mypage/inquiries");
  revalidatePath("/classroom");
  return {
    success: emailRequested
      ? "답변을 저장했습니다. 이메일 예약 결과는 발송 이력에서 확인해 주세요."
      : "답변을 저장했습니다. 회원은 내 문의에서 확인할 수 있습니다.",
  };
}
export async function savePost(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({
      title: z.string().trim().min(2).max(150),
      category: z.enum([
        "공지사항",
        "사업소식",
        "행사사진",
        "자료실",
        "업무협약",
      ]),
      body: z.string().trim().min(5).max(30000),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "제목과 5자 이상의 본문을 입력해 주세요." };
  const id = form.get("id");
  if (id && !z.uuid().safeParse(id).success)
    return { error: "게시글을 확인해 주세요." };
  const d = p.data;
  const saved = await transaction(async (c) => {
    let entityId: string;
    if (id) {
      const r = await c.query(
        "UPDATE posts SET title=$1,category=$2,body=$3,published=$4,pinned=$5,updated_at=now() WHERE id=$6 AND deleted_at IS NULL RETURNING id",
        [
          d.title,
          d.category,
          d.body,
          form.get("published") === "on",
          form.get("pinned") === "on",
          id,
        ],
      );
      if (!r.rows[0]) return null;
      entityId = r.rows[0].id;
    } else {
      const r = await c.query(
        "INSERT INTO posts(title,category,body,published,pinned) VALUES($1,$2,$3,$4,$5) RETURNING id",
        [
          d.title,
          d.category,
          d.body,
          form.get("published") === "on",
          form.get("pinned") === "on",
        ],
      );
      entityId = r.rows[0].id;
    }
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,$2,$3)",
      [user.id, id ? "게시글 수정" : "게시글 등록", entityId],
    );
    return entityId;
  });
  if (!saved) return { error: "수정할 수 없는 게시글입니다." };
  revalidatePath("/admin/posts");
  revalidatePath("/news");
  revalidatePath("/");
  if (!id) {
    const { redirect } = await import("next/navigation");
    redirect(`/admin/posts/${saved}`);
  }
  return { success: "게시글을 저장했습니다." };
}
export async function archivePost(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "게시글을 확인해 주세요." };
  await transaction(async (c) => {
    await c.query(
      "UPDATE posts SET deleted_at=now(),published=false,updated_at=now() WHERE id=$1",
      [id],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'게시글 보관',$2)",
      [user.id, id],
    );
  });
  revalidatePath("/news");
  revalidatePath("/");
  revalidatePath("/admin/posts");
  return { success: "게시글을 보관했습니다." };
}
export async function deletePostPermanently(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on")
    return { error: "삭제 확인란을 선택해 주세요." };
  const result = await transaction(async (c) => {
    const post = (
      await c.query(
        "SELECT title,deleted_at FROM posts WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!post) return { error: "이미 삭제된 게시글입니다." };
    if (!post.deleted_at)
      return { error: "보관함으로 옮긴 글만 완전히 삭제할 수 있습니다." };
    const linked = await c.query("SELECT 1 FROM agreements WHERE post_id=$1", [
      id,
    ]);
    if (linked.rows.length)
      return {
        error:
          "업무협약 자료와 연결된 글입니다. 업무협약 자료 메뉴에서 협약을 삭제해 주세요.",
      };
    const files = await c.query("SELECT id FROM attachments WHERE post_id=$1", [
      id,
    ]);
    await c.query("DELETE FROM posts WHERE id=$1", [id]);
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'게시글 완전 삭제',$2,$3)",
      [user.id, id, JSON.stringify({ title: post.title })],
    );
    return { files: files.rows.map((f) => f.id as string) };
  });
  if ("error" in result) return { error: result.error };
  const { removeAttachment } = await import("@/lib/attachment-storage");
  await Promise.all(
    result.files.map((f) => removeAttachment(f).catch(() => {})),
  );
  revalidatePath("/admin/posts");
  const { redirect } = await import("next/navigation");
  redirect("/admin/posts?archived=yes");
  return {};
}
export async function restorePost(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "게시글을 확인해 주세요." };
  await transaction(async (c) => {
    await c.query(
      "UPDATE posts SET deleted_at=NULL,published=false,updated_at=now() WHERE id=$1",
      [id],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id) VALUES($1,'게시글 복원',$2)",
      [user.id, id],
    );
  });
  revalidatePath("/admin/posts");
  return { success: "비공개 상태로 복원했습니다." };
}
export async function manualComplete(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), reason: z.string().trim().min(5).max(1000) })
    .safeParse(Object.fromEntries(form));
  if (!p.success)
    return { error: "수강신청과 5자 이상의 사유를 확인해 주세요." };
  await transaction(async (c) => {
    const r = await c.query(
      "UPDATE enrollments SET status='completed',completed_at=now() WHERE id=$1 AND status='active' RETURNING id,user_id",
      [p.data.id],
    );
    if (!r.rows[0]) return;
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'수동 수료',$2,$3)",
      [user.id, p.data.id, JSON.stringify({ reason: p.data.reason })],
    );
    await notifyMember(
      c,
      r.rows[0].user_id,
      "수료 완료",
      "수료 과정과 발급 문서를 확인해 주세요.",
      "/classroom",
      `completion:${p.data.id}`,
      "completion",
    );
  });
  revalidatePath("/admin/members");
  return { success: "수료 상태와 관리자·사유·일시를 기록했습니다." };
}

export async function moveLesson(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), direction: z.enum(["up", "down", "renumber"]) })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "차시를 확인해 주세요." };
  const courseId = await transaction(async (c) => {
    const [lesson] = (
      await c.query(
        "SELECT id,course_id,position FROM lessons WHERE id=$1 FOR UPDATE",
        [p.data.id],
      )
    ).rows;
    if (!lesson) return null;
    // Lock the course's lessons so concurrent moves cannot collide on UNIQUE(course_id,position).
    await c.query("SELECT id FROM lessons WHERE course_id=$1 FOR UPDATE", [
      lesson.course_id,
    ]);
    if (p.data.direction === "renumber") {
      await c.query(
        "UPDATE lessons l SET position=-o.n FROM (SELECT id,row_number() OVER (ORDER BY position,id) n FROM lessons WHERE course_id=$1) o WHERE l.id=o.id",
        [lesson.course_id],
      );
      await c.query(
        "UPDATE lessons SET position=-position WHERE course_id=$1",
        [lesson.course_id],
      );
    } else {
      const [neighbor] = (
        await c.query(
          p.data.direction === "up"
            ? "SELECT id,position FROM lessons WHERE course_id=$1 AND position<$2 ORDER BY position DESC LIMIT 1"
            : "SELECT id,position FROM lessons WHERE course_id=$1 AND position>$2 ORDER BY position LIMIT 1",
          [lesson.course_id, lesson.position],
        )
      ).rows;
      if (!neighbor) return lesson.course_id;
      await c.query("UPDATE lessons SET position=-1 WHERE id=$1", [lesson.id]);
      await c.query("UPDATE lessons SET position=$1 WHERE id=$2", [
        lesson.position,
        neighbor.id,
      ]);
      await c.query("UPDATE lessons SET position=$1 WHERE id=$2", [
        neighbor.position,
        lesson.id,
      ]);
    }
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'차시 순서 변경',$2,$3)",
      [user.id, p.data.id, JSON.stringify({ direction: p.data.direction })],
    );
    return lesson.course_id;
  });
  if (!courseId) return { error: "차시를 찾을 수 없습니다." };
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/courses/[slug]", "page");
  return { success: "순서를 변경했습니다." };
}
export async function deleteInquiry(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const user = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "on")
    return { error: "삭제 확인란을 선택해 주세요." };
  const removed = await transaction(async (c) => {
    const r = await c.query(
      "DELETE FROM inquiries WHERE id=$1 RETURNING subject",
      [id],
    );
    if (!r.rows[0]) return false;
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'문의 삭제',$2,$3)",
      [user.id, id, JSON.stringify({ subject: r.rows[0].subject })],
    );
    return true;
  });
  revalidatePath("/admin/inquiries");
  revalidatePath("/mypage/inquiries");
  return removed
    ? { success: "문의를 삭제했습니다." }
    : { error: "이미 삭제된 문의입니다." };
}
