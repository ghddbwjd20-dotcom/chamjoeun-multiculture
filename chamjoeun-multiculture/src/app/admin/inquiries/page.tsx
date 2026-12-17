import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { query } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { Modal } from "@/components/modal";
import { answerInquiry, deleteInquiry } from "../actions";
const pageSize = 30;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = ["received", "answered"].includes(params.status ?? "")
    ? params.status!
    : "";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const list = await query(
    `SELECT * FROM inquiries
     WHERE ($1='' OR subject ILIKE $2 OR name ILIKE $2 OR email ILIKE $2 OR message ILIKE $2)
       AND ($3='' OR status=$3)
     ORDER BY created_at DESC,id DESC LIMIT $4 OFFSET $5`,
    [q, `%${q}%`, status, pageSize + 1, (page - 1) * pageSize],
  );
  const [counts] = await query(
    "SELECT count(*)::int total,count(*) FILTER(WHERE status='received')::int waiting FROM inquiries",
  );
  const link = (next: Record<string, string | number>) => {
    const sp = new URLSearchParams();
    const merged = { q, status, page: 1, ...next };
    for (const [k, v] of Object.entries(merged))
      if (v && !(k === "page" && v === 1)) sp.set(k, String(v));
    const s = sp.toString();
    return `/admin/inquiries${s ? `?${s}` : ""}`;
  };
  const date = (v: Date) =>
    new Date(v).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
  return (
    <>
      <h2 className="section-title">문의 관리</h2>
      <p className="muted">
        전체 {counts.total}건 · 답변 대기 {counts.waiting}건. 제목을 누르면
        내용과 답변 입력 창이 열립니다.
      </p>
      <form className="admin-search" action="/admin/inquiries">
        <label>
          검색
          <input
            name="q"
            defaultValue={q}
            placeholder="제목·이름·이메일·내용"
            maxLength={100}
          />
        </label>
        <label>
          상태
          <select name="status" defaultValue={status}>
            <option value="">전체</option>
            <option value="received">답변 대기</option>
            <option value="answered">답변 완료</option>
          </select>
        </label>
        <button className="button primary" type="submit">
          검색
        </button>
        {(q || status) && (
          <Link className="button outline" href="/admin/inquiries">
            초기화
          </Link>
        )}
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>접수일</th>
              <th>상태</th>
              <th>제목</th>
              <th>보낸 사람</th>
              <th>회원</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, pageSize).map((i) => (
              <tr key={i.id}>
                <td style={{ whiteSpace: "nowrap" }}>{date(i.created_at)}</td>
                <td>
                  <span
                    className={`status-pill${i.status === "answered" ? "" : " warn"}`}
                  >
                    {i.status === "answered" ? "답변 완료" : "답변 대기"}
                  </span>
                </td>
                <td>
                  <Modal
                    label={i.subject}
                    title={i.subject}
                    description={`${i.name} · ${i.email} · ${date(i.created_at)}`}
                    buttonClassName="link-button"
                    size="large"
                  >
                    <p className="inquiry-message">{i.message}</p>
                    <ActionForm
                      action={answerInquiry}
                      label="답변 기록 저장"
                      resetOnSuccess
                    >
                      <input name="id" type="hidden" value={i.id} />
                      <label>
                        관리자 답변
                        <textarea
                          name="answer"
                          defaultValue={i.answer ?? ""}
                          minLength={5}
                          maxLength={5000}
                          rows={6}
                          required
                        />
                      </label>
                      <label className="checkbox">
                        <input
                          type="checkbox"
                          name="emailReply"
                          defaultChecked={!i.user_id && i.status !== "answered"}
                        />
                        <span>문의에 입력한 이메일로 답변 발송 예약</span>
                      </label>
                    </ActionForm>
                    <ActionForm action={deleteInquiry} label="문의 삭제">
                      <input name="id" type="hidden" value={i.id} />
                      <label className="checkbox">
                        <input name="confirm" type="checkbox" required />
                        <span>이 문의와 답변을 영구히 삭제합니다.</span>
                      </label>
                    </ActionForm>
                  </Modal>
                </td>
                <td>
                  {i.name}
                  <br />
                  <a href={`mailto:${i.email}`}>{i.email}</a>
                </td>
                <td>{i.user_id ? "회원" : "비회원"}</td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={5} className="muted">
                  {q || status
                    ? "조건에 맞는 문의가 없습니다."
                    : "접수된 문의가 없습니다."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <nav className="section-links" aria-label="문의 목록 페이지">
        {page > 1 && <Link href={link({ page: page - 1 })}>이전 페이지</Link>}
        {list.length > pageSize && (
          <Link href={link({ page: page + 1 })}>다음 페이지</Link>
        )}
      </nav>
    </>
  );
}
