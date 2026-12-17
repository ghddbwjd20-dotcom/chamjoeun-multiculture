import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { query } from "@/lib/db";
import { CourseForm } from "@/components/course-form";
import { Modal } from "@/components/modal";
const statusName: Record<string, string> = {
  published: "공개",
  draft: "작성 중",
  archived: "보관",
};
export default async function Page() {
  await requireAdmin();
  const courses = await query(
    "SELECT c.*,(SELECT count(*)::int FROM lessons l WHERE l.course_id=c.id) lesson_count FROM courses c ORDER BY c.created_at DESC",
  );
  return (
    <>
      <h2 className="section-title">교육과정</h2>
      <div className="admin-toolbar">
        <p className="muted">
          과정명을 누르면 과정 정보와 차시·영상을 관리할 수 있습니다.
        </p>
        <Modal label="+ 새 과정 등록" title="새 과정 등록" size="large">
          <CourseForm />
        </Modal>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>과정명</th>
              <th>분야</th>
              <th>수강료</th>
              <th>차시</th>
              <th>상태</th>
              <th>등록일</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className="link-button" href={`/admin/courses/${c.id}`}>
                    {c.title}
                  </Link>
                </td>
                <td>{c.category}</td>
                <td>{c.price ? `${c.price.toLocaleString()}원` : "무료"}</td>
                <td>{c.lesson_count}개</td>
                <td>
                  <span
                    className={`status-pill${c.status === "published" ? "" : " off"}`}
                  >
                    {statusName[c.status] ?? c.status}
                  </span>
                </td>
                <td>
                  {new Date(c.created_at).toLocaleDateString("ko-KR", {
                    timeZone: "Asia/Seoul",
                  })}
                </td>
              </tr>
            ))}
            {!courses.length && (
              <tr>
                <td colSpan={6} className="muted">
                  등록한 과정이 없습니다. 새 과정 등록을 눌러 첫 과정을
                  만드세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
