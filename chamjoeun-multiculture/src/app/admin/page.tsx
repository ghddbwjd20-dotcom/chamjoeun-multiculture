import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import Link from "next/link";
import { GraduationCap, Video, Newspaper, MessageSquare } from "lucide-react";
export default async function Page() {
  await requireAdmin();
  const [s] = await query(
    `SELECT (SELECT count(*) FROM users) members,(SELECT count(*) FROM courses) courses,(SELECT count(*) FROM enrollments WHERE status<>'cancelled') enrollments,(SELECT count(*) FROM inquiries WHERE status='received') inquiries`,
  );
  const logs = await query(
    "SELECT a.action,a.created_at,u.name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 10",
  );
  return (
    <>
      <div className="stat-grid">
        {[
          ["가입 회원", s.members, "/admin/members"],
          ["교육과정", s.courses, "/admin/courses"],
          ["수강신청", s.enrollments, "/admin/members"],
          ["미답변 문의", s.inquiries, "/admin/inquiries"],
        ].map(([label, value, href]) => (
          <Link className="stat-card" key={label} href={href}>
            <span>{label}</span>
            <strong>{Number(value).toLocaleString("ko-KR")}</strong>
            <small>상세 내역 보기</small>
          </Link>
        ))}
      </div>
      <h2 className="section-title">자주 하는 작업</h2>
      <div className="admin-quick-grid">
        {[
          {
            href: "/admin/courses",
            title: "교육과정 등록",
            text: "과정 정보와 차시 구성",
            icon: GraduationCap,
          },
          {
            href: "/admin/videos",
            title: "강의 영상 업로드",
            text: "영상 등록과 변환 상태 확인",
            icon: Video,
          },
          {
            href: "/admin/posts/new",
            title: "기관소식 작성",
            text: "공지·사업소식·업무협약 등록",
            icon: Newspaper,
          },
          {
            href: "/admin/inquiries",
            title: "문의 답변",
            text: "접수된 문의 확인과 답변",
            icon: MessageSquare,
          },
        ].map(({ href, title, text, icon: Icon }) => (
          <Link className="admin-quick-link" href={href} key={href}>
            <Icon size={23} />
            <strong>{title}</strong>
            <span>{text}</span>
          </Link>
        ))}
      </div>
      <h2 className="section-title">최근 운영 기록</h2>
      {logs.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>작업</th>
                <th>담당자</th>
                <th>일시</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l, i) => (
                <tr key={i}>
                  <td>{l.action}</td>
                  <td>{l.name ?? "시스템"}</td>
                  <td>
                    {new Date(l.created_at).toLocaleString("ko-KR", {
                      timeZone: "Asia/Seoul",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-empty">
          아직 운영 기록이 없습니다. 관리 작업을 진행하면 이곳에서 확인할 수
          있습니다.
        </div>
      )}
    </>
  );
}
