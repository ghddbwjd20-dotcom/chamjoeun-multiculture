import { requireAdmin } from "@/lib/auth";
import { sendMemberPasswordReset } from "@/app/auth-recovery";
import { mailConfigured } from "@/lib/mail";
import { query } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { Modal } from "@/components/modal";
import { manualComplete } from "../actions";
import {
  updateMember,
  setMemberRole,
  suspendMember,
  restoreMember,
  withdrawMember,
  grantEnrollment,
  changeEnrollment,
} from "./actions";
import Link from "next/link";
import { z } from "zod";
import { AdminStatus } from "@/components/admin-status";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    course?: string;
    q?: string;
    page?: string;
    mq?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const course = z.uuid().safeParse(params.course).success
    ? params.course!
    : "";
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const memberSearch =
    typeof params.mq === "string" ? params.mq.trim().slice(0, 100) : "";
  const courses = await query(
    "SELECT id,title,duration_days FROM courses ORDER BY title,id",
  );
  const members = await query(
    "SELECT id,name,email,role,phone,organization,marketing_consent,created_at,email_verified_at,suspended_at,suspended_reason FROM users WHERE deleted_at IS NULL AND (name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1) ORDER BY created_at DESC LIMIT 100",
    [`%${memberSearch}%`],
  );
  const list = await query(
    `SELECT e.*,u.name,u.email,c.title,stats.watched,stats.total,a.detail AS completion_detail,
      a.created_at AS completion_logged_at,actor.name AS completion_actor
      FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
      LEFT JOIN LATERAL (
        SELECT COALESCE(sum(p.watched_seconds),0) watched,COALESCE(sum(l.duration_seconds),0) total
        FROM lessons l LEFT JOIN lesson_progress p ON p.lesson_id=l.id AND p.user_id=e.user_id
        WHERE l.course_id=e.course_id
      ) stats ON true
      LEFT JOIN LATERAL (
        SELECT actor_id,detail,created_at FROM audit_logs WHERE entity_id=e.id::text AND action='수동 수료'
        ORDER BY created_at DESC,id DESC LIMIT 1
      ) a ON e.status='completed'
      LEFT JOIN users actor ON actor.id=a.actor_id
      WHERE (NULLIF($1,'')::uuid IS NULL OR e.course_id=NULLIF($1,'')::uuid)
      AND (u.name ILIKE $2 OR u.email ILIKE $2)
      ORDER BY e.enrolled_at DESC,e.id DESC LIMIT 31 OFFSET $3`,
    [course, `%${search}%`, (page - 1) * 30],
  );
  const resetAvailable = mailConfigured() && Boolean(process.env.APP_URL);
  const pageHref = (n: number) =>
    `/admin/members?${new URLSearchParams({ course, q: search, mq: memberSearch, page: String(n) })}`;
  return (
    <>
      <h2 className="section-title">회원</h2>
      {!resetAvailable && (
        <p className="alert">
          재설정 메일을 보내려면 이메일 발송 설정이 필요합니다.{" "}
          <Link href="/admin/integrations">연동 상태 확인 →</Link>
        </p>
      )}
      <form className="form member-enrollment-filters" method="get">
        <label>
          회원 검색
          <input
            name="mq"
            defaultValue={memberSearch}
            maxLength={100}
            placeholder="이름·이메일·전화번호"
          />
        </label>
        <button className="button outline">검색</button>
        <a className="button outline" href="/api/admin/export/members">
          회원 목록 CSV 내려받기
        </a>
      </form>
      <p className="muted">최근 가입 순으로 최대 100명까지 표시합니다.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>이름</th>
              <th>이메일</th>
              <th>권한</th>
              <th>가입일</th>
              <th>비밀번호</th>
              <th>회원 관리</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.email}</td>
                <td>
                  {m.role === "admin" ? "관리자" : "일반 회원"}
                  {m.suspended_at && (
                    <>
                      <br />
                      <strong style={{ color: "#b42318" }}>이용 정지</strong>
                    </>
                  )}
                </td>
                <td>
                  {new Date(m.created_at).toLocaleDateString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}
                </td>
                <td>
                  {m.role === "member" && m.email_verified_at ? (
                    resetAvailable ? (
                      <Modal
                        label="재설정 메일"
                        title={`비밀번호 재설정 메일 · ${m.name}`}
                        description={`${m.email}로 30분 동안 유효한 재설정 링크를 보냅니다.`}
                        size="small"
                        buttonClassName="button outline small"
                      >
                        <ActionForm
                          action={sendMemberPasswordReset}
                          label="링크 발송"
                        >
                          <input type="hidden" name="id" value={m.id} />
                          <label className="checkbox">
                            <input name="confirm" type="checkbox" required />
                            등록 이메일로 발송합니다.
                          </label>
                        </ActionForm>
                      </Modal>
                    ) : (
                      <span className="muted">메일 설정 대기</span>
                    )
                  ) : (
                    <span className="muted">
                      {m.role === "admin" ? "—" : "이메일 미인증"}
                    </span>
                  )}
                </td>
                <td>
                  <MemberTools member={m} courses={courses} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="section-title" style={{ marginTop: 40 }}>
        과정별 수강생 · 학습 현황
      </h2>
      <form className="form member-enrollment-filters" method="get">
        <label>
          교육과정
          <select name="course" defaultValue={course}>
            <option value="">전체 과정</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          회원 이름 또는 이메일
          <input
            name="q"
            defaultValue={search}
            maxLength={100}
            placeholder="이름 또는 이메일 입력"
          />
        </label>
        <button className="button outline">조회</button>
        <a className="button outline" href="/api/admin/export/enrollments">
          수강·진도 CSV 내려받기
        </a>
      </form>
      <div className="stack">
        {list.slice(0, 30).map((e) => (
          <div className="info-card" key={e.id}>
            <AdminStatus value={e.status} />
            <h3 style={{ marginTop: 12 }}>{e.title}</h3>
            <p>
              {e.name} · {e.email}
            </p>
            <p>
              인정 시청시간 {Math.floor(Number(e.watched) / 60)}분{" "}
              {Math.floor(Number(e.watched) % 60)}초 · 진도{" "}
              {Number(e.total) > 0
                ? Math.min(
                    100,
                    Math.floor((Number(e.watched) / Number(e.total)) * 100),
                  )
                : 0}
              %
            </p>
            {e.completion_logged_at && (
              <p>
                수동 수료 · {e.completion_actor ?? "관리자"} ·{" "}
                {new Date(e.completion_logged_at).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}{" "}
                · {e.completion_detail?.reason}
              </p>
            )}
            <p>
              수강 기한{" "}
              {new Date(e.expires_at).toLocaleDateString("ko-KR", {
                timeZone: "Asia/Seoul",
              })}
            </p>
            {e.status !== "cancelled" && (
              <Modal
                label="기간 연장 · 수강 취소"
                title={`수강 관리 · ${e.name} · ${e.title}`}
                buttonClassName="button outline small"
              >
                <ActionForm action={changeEnrollment} label="기간 연장">
                  <input name="id" type="hidden" value={e.id} />
                  <input name="operation" type="hidden" value="extend" />
                  <label>
                    연장 일수
                    <input
                      name="days"
                      type="number"
                      min={1}
                      max={3650}
                      defaultValue={30}
                      required
                    />
                  </label>
                  <label>
                    사유
                    <input
                      name="reason"
                      required
                      minLength={2}
                      maxLength={500}
                    />
                  </label>
                </ActionForm>
                <ActionForm action={changeEnrollment} label="수강 취소">
                  <input name="id" type="hidden" value={e.id} />
                  <input name="operation" type="hidden" value="cancel" />
                  <label>
                    사유
                    <input
                      name="reason"
                      required
                      minLength={2}
                      maxLength={500}
                    />
                  </label>
                  <label className="checkbox">
                    <input name="confirm" type="checkbox" required />
                    수강을 즉시 종료합니다. 결제 환불은 별도로 처리합니다.
                  </label>
                </ActionForm>
              </Modal>
            )}
            {e.status === "active" && (
              <ActionForm action={manualComplete} label="수동 수료 처리">
                <input name="id" type="hidden" value={e.id} />
                <label>
                  처리 사유
                  <input
                    name="reason"
                    required
                    minLength={5}
                    maxLength={1000}
                  />
                </label>
              </ActionForm>
            )}
          </div>
        ))}
        {!list.length && <p className="muted">수강신청 내역이 없습니다.</p>}
      </div>
      {(page > 1 || list.length > 30) && (
        <nav className="section-links" aria-label="수강생 목록 페이지">
          {page > 1 && <Link href={pageHref(page - 1)}>이전</Link>}
          <span>{page}페이지</span>
          {list.length > 30 && <Link href={pageHref(page + 1)}>다음</Link>}
        </nav>
      )}
    </>
  );
}

type MemberRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string;
  organization: string;
  marketing_consent: boolean;
  suspended_at: string | null;
  suspended_reason: string;
};
function MemberTools({
  member: m,
  courses,
}: {
  member: Record<string, unknown>;
  courses: Record<string, unknown>[];
}) {
  const member = m as MemberRow;
  return (
    <Modal
      label="관리"
      title={`회원 관리 · ${member.name}`}
      description={member.email}
      size="large"
      buttonClassName="button outline small"
    >
      <ActionForm action={updateMember} label="정보 저장">
        <input type="hidden" name="id" value={member.id} />
        <label>
          이름
          <input
            name="name"
            defaultValue={member.name}
            required
            maxLength={40}
          />
        </label>
        <label>
          전화번호
          <input name="phone" defaultValue={member.phone} maxLength={24} />
        </label>
        <label>
          소속
          <input
            name="organization"
            defaultValue={member.organization}
            maxLength={100}
          />
        </label>
        <label className="checkbox">
          <input
            name="marketing"
            type="checkbox"
            defaultChecked={member.marketing_consent}
          />
          소식 수신 동의
        </label>
      </ActionForm>
      <ActionForm action={grantEnrollment} label="수강권 부여">
        <input type="hidden" name="user_id" value={member.id} />
        <label>
          교육과정
          <select name="course_id" required>
            {courses.map((c) => (
              <option key={String(c.id)} value={String(c.id)}>
                {String(c.title)}
              </option>
            ))}
          </select>
        </label>
        <label>
          수강 일수
          <input
            name="days"
            type="number"
            min={1}
            max={3650}
            defaultValue={70}
            required
          />
        </label>
        <label>
          사유 (예: 법무부 지원 과정, 전화 신청)
          <input name="reason" required minLength={2} maxLength={500} />
        </label>
      </ActionForm>
      <ActionForm action={setMemberRole} label="권한 변경">
        <input type="hidden" name="id" value={member.id} />
        <label>
          권한
          <select name="role" defaultValue={member.role}>
            <option value="member">일반 회원</option>
            <option value="admin">관리자</option>
          </select>
        </label>
        <label className="checkbox">
          <input name="confirm" type="checkbox" required />
          관리자는 회원·결제 정보를 모두 볼 수 있습니다.
        </label>
      </ActionForm>
      {member.role === "member" &&
        (member.suspended_at ? (
          <ActionForm action={restoreMember} label="정지 해제">
            <input type="hidden" name="id" value={member.id} />
            <p className="muted">정지 사유: {member.suspended_reason}</p>
          </ActionForm>
        ) : (
          <ActionForm action={suspendMember} label="이용 정지">
            <input type="hidden" name="id" value={member.id} />
            <label>
              정지 사유
              <input name="reason" required minLength={2} maxLength={500} />
            </label>
          </ActionForm>
        ))}
      {member.role === "member" && (
        <ActionForm action={withdrawMember} label="강제 탈퇴">
          <input type="hidden" name="id" value={member.id} />
          <label>
            탈퇴 사유
            <input name="reason" required minLength={2} maxLength={500} />
          </label>
          <label className="checkbox">
            <input name="confirm" type="checkbox" required />
            개인정보를 지우고 되돌릴 수 없음을 확인했습니다.
          </label>
        </ActionForm>
      )}
    </Modal>
  );
}
