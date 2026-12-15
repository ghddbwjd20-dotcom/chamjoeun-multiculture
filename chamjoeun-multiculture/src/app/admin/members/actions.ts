"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { notifyMember } from "@/lib/delivery";
import { hashPassword } from "@/lib/password";
import type { FormState } from "@/components/form";

const reason = z.string().trim().min(2).max(500);
const done = (success: string): FormState => {
  revalidatePath("/admin/members");
  return { success };
};
async function log(
  c: { query: (sql: string, values?: unknown[]) => Promise<unknown> },
  actor: string,
  action: string,
  entity: string,
  detail: object = {},
) {
  await c.query(
    "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,$2,$3,$4)",
    [actor, action, entity, JSON.stringify(detail)],
  );
}

export async function updateMember(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({
      id: z.uuid(),
      name: z.string().trim().min(1).max(40),
      phone: z
        .string()
        .trim()
        .regex(/^(?:\+?[\d ()-]{8,24})?$/),
      organization: z.string().trim().max(100),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "이름과 전화번호 형식을 확인해 주세요." };
  const d = p.data;
  const updated = await transaction(async (c) => {
    const r = await c.query(
      "UPDATE users SET name=$1,phone=$2,organization=$3,marketing_consent=$4 WHERE id=$5 AND deleted_at IS NULL RETURNING id",
      [d.name, d.phone, d.organization, form.get("marketing") === "on", d.id],
    );
    if (r.rows[0]) await log(c, admin.id, "회원정보 수정", d.id);
    return Boolean(r.rows[0]);
  });
  return updated
    ? done("회원정보를 저장했습니다.")
    : { error: "회원을 찾을 수 없습니다." };
}

export async function setMemberRole(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), role: z.enum(["member", "admin"]) })
    .safeParse(Object.fromEntries(form));
  if (!p.success || form.get("confirm") !== "on")
    return { error: "권한과 확인 항목을 선택해 주세요." };
  if (p.data.id === admin.id)
    return { error: "본인 권한은 다른 관리자가 변경해야 합니다." };
  return transaction(async (c) => {
    // Serialize role changes so two admins cannot demote each other at once.
    await c.query("SELECT pg_advisory_xact_lock(7042030)");
    const [target] = (
      await c.query(
        "SELECT role,email_verified_at,suspended_at FROM users WHERE id=$1 AND deleted_at IS NULL",
        [p.data.id],
      )
    ).rows;
    if (!target) return { error: "회원을 찾을 수 없습니다." };
    if (
      p.data.role === "admin" &&
      (!target.email_verified_at || target.suspended_at)
    )
      return {
        error: "이메일 인증을 마친 정상 계정만 관리자로 지정할 수 있습니다.",
      };
    if (target.role === p.data.role)
      return { success: "이미 같은 권한입니다." };
    await c.query("UPDATE users SET role=$1 WHERE id=$2", [
      p.data.role,
      p.data.id,
    ]);
    // Existing sessions pick up the new role on the next request; sign out to be explicit.
    await c.query("DELETE FROM sessions WHERE user_id=$1", [p.data.id]);
    await log(c, admin.id, "회원 권한 변경", p.data.id, {
      from: target.role,
      to: p.data.role,
    });
    return done(
      p.data.role === "admin"
        ? "관리자로 지정했습니다. 해당 회원은 다시 로그인하면 관리자 메뉴를 사용할 수 있습니다."
        : "일반 회원으로 변경했습니다.",
    );
  });
}

export async function suspendMember(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), reason })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "정지 사유를 2자 이상 입력해 주세요." };
  if (p.data.id === admin.id)
    return { error: "본인 계정은 정지할 수 없습니다." };
  return transaction(async (c) => {
    const r = await c.query(
      "UPDATE users SET suspended_at=now(),suspended_reason=$1 WHERE id=$2 AND role='member' AND deleted_at IS NULL AND suspended_at IS NULL RETURNING id",
      [p.data.reason, p.data.id],
    );
    if (!r.rows[0])
      return {
        error:
          "정지할 수 없는 계정입니다. 관리자는 먼저 일반 회원으로 변경해 주세요.",
      };
    await c.query("DELETE FROM sessions WHERE user_id=$1", [p.data.id]);
    await log(c, admin.id, "회원 이용 정지", p.data.id, {
      reason: p.data.reason,
    });
    return done("이용을 정지하고 로그인 상태를 해제했습니다.");
  });
}

export async function restoreMember(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const id = form.get("id");
  if (!z.uuid().safeParse(id).success)
    return { error: "회원을 확인해 주세요." };
  return transaction(async (c) => {
    const r = await c.query(
      "UPDATE users SET suspended_at=NULL,suspended_reason='' WHERE id=$1 AND deleted_at IS NULL AND suspended_at IS NOT NULL RETURNING id",
      [id],
    );
    if (!r.rows[0]) return { error: "정지 상태가 아닙니다." };
    await log(c, admin.id, "회원 이용 정지 해제", String(id));
    return done("정지를 해제했습니다.");
  });
}

export async function withdrawMember(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({ id: z.uuid(), reason })
    .safeParse(Object.fromEntries(form));
  if (!p.success || form.get("confirm") !== "on")
    return { error: "탈퇴 사유와 확인 항목을 입력해 주세요." };
  return transaction(async (c) => {
    // Same anonymisation as member self-withdrawal; payment and issue records stay for legal retention.
    const r = await c.query(
      "UPDATE users SET name='탈퇴회원',email=$1,password_hash=$2,phone='',organization='',interests='[]',marketing_consent=false,deleted_at=now() WHERE id=$3 AND role='member' AND deleted_at IS NULL RETURNING id",
      [
        `withdrawn-${p.data.id}@invalid.local`,
        hashPassword(randomBytes(32).toString("hex")),
        p.data.id,
      ],
    );
    if (!r.rows[0])
      return {
        error:
          "탈퇴 처리할 수 없는 계정입니다. 관리자는 먼저 일반 회원으로 변경해 주세요.",
      };
    for (const table of [
      "sessions",
      "social_accounts",
      "auth_tokens",
      "push_subscriptions",
    ])
      await c.query(`DELETE FROM ${table} WHERE user_id=$1`, [p.data.id]);
    await log(c, admin.id, "회원 강제 탈퇴", p.data.id, {
      reason: p.data.reason,
    });
    return done("탈퇴 처리했습니다. 결제·발급 기록은 보존됩니다.");
  });
}

export async function grantEnrollment(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({
      user_id: z.uuid(),
      course_id: z.uuid(),
      days: z.coerce.number().int().min(1).max(3650),
      reason,
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "과정·수강 일수·사유를 확인해 주세요." };
  const d = p.data;
  return transaction(async (c) => {
    const [member] = (
      await c.query("SELECT id FROM users WHERE id=$1 AND deleted_at IS NULL", [
        d.user_id,
      ])
    ).rows;
    const [course] = (
      await c.query("SELECT id,title FROM courses WHERE id=$1", [d.course_id])
    ).rows;
    if (!member || !course)
      return { error: "회원 또는 과정을 찾을 수 없습니다." };
    const r = await c.query(
      `INSERT INTO enrollments(user_id,course_id,expires_at) VALUES($1,$2,now()+($3 * interval '1 day'))
       ON CONFLICT(user_id,course_id) DO UPDATE SET status='active',completed_at=NULL,expires_at=EXCLUDED.expires_at
       WHERE enrollments.status='cancelled' RETURNING id`,
      [d.user_id, d.course_id, d.days],
    );
    if (!r.rows[0])
      return {
        error:
          "이미 수강 중이거나 수료한 과정입니다. 기간 연장을 이용해 주세요.",
      };
    await log(c, admin.id, "수강권 수동 부여", r.rows[0].id, {
      reason: d.reason,
      days: d.days,
    });
    await notifyMember(
      c,
      d.user_id,
      "수강 등록 안내",
      `${course.title} 수강이 등록되었습니다.`,
      "/classroom",
      `admin-grant:${r.rows[0].id}:${Date.now()}`,
      "enrollment",
    );
    return done("수강권을 부여했습니다.");
  });
}

export async function changeEnrollment(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({
      id: z.uuid(),
      operation: z.enum(["extend", "cancel"]),
      days: z.coerce.number().int().min(1).max(3650).optional(),
      reason,
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "처리 내용과 사유를 확인해 주세요." };
  const d = p.data;
  return transaction(async (c) => {
    if (d.operation === "extend") {
      if (!d.days) return { error: "연장할 일수를 입력해 주세요." };
      const r = await c.query(
        "UPDATE enrollments SET expires_at=GREATEST(expires_at,now())+($1 * interval '1 day') WHERE id=$2 AND status<>'cancelled' RETURNING expires_at",
        [d.days, d.id],
      );
      if (!r.rows[0]) return { error: "연장할 수 있는 수강 내역이 아닙니다." };
      await log(c, admin.id, "수강 기간 연장", d.id, {
        reason: d.reason,
        days: d.days,
      });
      return done("수강 기간을 연장했습니다.");
    }
    if (form.get("confirm") !== "on")
      return { error: "수강 취소 확인 항목을 선택해 주세요." };
    const r = await c.query(
      "UPDATE enrollments SET status='cancelled' WHERE id=$1 AND status<>'cancelled' RETURNING id",
      [d.id],
    );
    if (!r.rows[0]) return { error: "이미 취소된 수강입니다." };
    await c.query(
      "UPDATE watch_sessions w SET expires_at=now() FROM enrollments e JOIN lessons l ON l.course_id=e.course_id WHERE e.id=$1 AND w.user_id=e.user_id AND w.lesson_id=l.id AND w.expires_at>now()",
      [d.id],
    );
    await log(c, admin.id, "수강 수동 취소", d.id, { reason: d.reason });
    return done(
      "수강을 취소했습니다. 유료 결제 환불은 결제·환불 메뉴에서 별도로 처리해 주세요.",
    );
  });
}
