import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { toCsv } from "@/lib/csv";

const exports: Record<
  string,
  { title: string; header: string[]; sql: string; columns: string[] }
> = {
  members: {
    title: "회원목록",
    header: [
      "이름",
      "이메일",
      "전화번호",
      "소속",
      "권한",
      "이메일 인증",
      "소식 수신",
      "이용 정지",
      "가입일",
    ],
    sql: "SELECT name,email,phone,organization,role,email_verified_at IS NOT NULL verified,marketing_consent,suspended_at,created_at FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC",
    columns: [
      "name",
      "email",
      "phone",
      "organization",
      "role",
      "verified",
      "marketing_consent",
      "suspended_at",
      "created_at",
    ],
  },
  enrollments: {
    title: "수강진도",
    header: [
      "과정",
      "이름",
      "이메일",
      "상태",
      "신청일",
      "수강기한",
      "수료일",
      "인정 시청(분)",
      "전체 길이(분)",
      "진도율(%)",
    ],
    sql: `SELECT c.title,u.name,u.email,e.status,e.enrolled_at,e.expires_at,e.completed_at,
      round(COALESCE(s.watched,0)::numeric/60,1) watched,round(COALESCE(s.total,0)::numeric/60,1) total,
      CASE WHEN COALESCE(s.total,0)>0 THEN LEAST(100,floor(s.watched*100/s.total)) ELSE 0 END rate
      FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
      LEFT JOIN LATERAL (SELECT sum(p.watched_seconds) watched,sum(l.duration_seconds) total FROM lessons l
        LEFT JOIN lesson_progress p ON p.lesson_id=l.id AND p.user_id=e.user_id WHERE l.course_id=e.course_id) s ON true
      ORDER BY c.title,e.enrolled_at DESC`,
    columns: [
      "title",
      "name",
      "email",
      "status",
      "enrolled_at",
      "expires_at",
      "completed_at",
      "watched",
      "total",
      "rate",
    ],
  },
  payments: {
    title: "결제내역",
    header: [
      "주문번호",
      "과정",
      "이름",
      "이메일",
      "금액",
      "환불액",
      "상태",
      "결제구분",
      "결제일",
      "주문일",
    ],
    sql: "SELECT o.id,o.course_title,u.name,u.email,o.amount,o.refunded_amount,o.status,o.payment_mode,o.paid_at,o.created_at FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC",
    columns: [
      "id",
      "course_title",
      "name",
      "email",
      "amount",
      "refunded_amount",
      "status",
      "payment_mode",
      "paid_at",
      "created_at",
    ],
  },
  documents: {
    title: "발급내역",
    header: [
      "문서번호",
      "종류",
      "이름",
      "과정",
      "발급일",
      "취소일",
      "취소 사유",
    ],
    sql: "SELECT d.document_number,CASE d.kind WHEN 'completion' THEN '수료증' ELSE '자격증' END kind,u.name,c.title,d.issued_at,d.revoked_at,d.revoke_reason FROM issued_documents d JOIN users u ON u.id=d.user_id JOIN courses c ON c.id=d.course_id ORDER BY d.issued_at DESC",
    columns: [
      "document_number",
      "kind",
      "name",
      "title",
      "issued_at",
      "revoked_at",
      "revoke_reason",
    ],
  },
};

export async function GET(
  _: Request,
  { params }: { params: Promise<{ kind: string }> },
) {
  const user = await currentUser();
  if (user?.role !== "admin") return new Response(null, { status: 403 });
  const { kind } = await params;
  const spec = exports[kind];
  if (!spec) return new Response(null, { status: 404 });
  const rows = await query(spec.sql);
  await query(
    "INSERT INTO audit_logs(actor_id,action,detail) VALUES($1,'관리자 자료 내려받기',$2)",
    [user.id, JSON.stringify({ kind, rows: rows.length })],
  );
  const day = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Seoul",
  });
  const name = encodeURIComponent(`참조은다문화_${spec.title}_${day}.csv`);
  return new Response(
    toCsv(
      spec.header,
      rows.map((r) => spec.columns.map((c) => r[c])),
    ),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${name}`,
        "Cache-Control": "no-store",
      },
    },
  );
}
