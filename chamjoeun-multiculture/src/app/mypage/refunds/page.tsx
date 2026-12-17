import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { MyPageShell } from "@/components/mypage-shell";
import { requestRefund } from "./actions";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string }>;
}) {
  const { requested } = await searchParams;
  const user = await requireUser();
  const orders = await query(
    "SELECT o.id,o.course_title,o.amount FROM orders o WHERE user_id=$1 AND status='paid' AND NOT EXISTS(SELECT 1 FROM refund_requests r WHERE r.order_id=o.id) ORDER BY created_at DESC",
    [user.id],
  );
  const requests = await query(
    "SELECT r.*,o.course_title FROM refund_requests r JOIN orders o ON o.id=r.order_id WHERE r.user_id=$1 ORDER BY r.created_at DESC",
    [user.id],
  );
  return (
    <MyPageShell
      active="refunds"
      name={user.name}
      email={user.email}
      title="환불 신청·처리 내역"
      description="신청 접수는 자동 환불이 아닙니다. 기관이 수강·결제 내역과 환불 기준을 확인해 처리합니다."
    >
      <div className="mypage-content">
        <div className="mypage-toolbar">
          <Link className="button small outline" href="/mypage?tab=payments">
            결제 내역
          </Link>
          <Link className="button small outline" href="/refund">
            취소·환불 기준
          </Link>
        </div>
        {requested && (
          <p className="alert" role="status">
            환불 신청을 접수했습니다. 기관에서 확인 후 3영업일 이내에
            처리·안내합니다. 진행 상태는 아래 처리 내역에서 확인할 수 있습니다.
          </p>
        )}
        {orders.length ? (
          <ActionForm action={requestRefund} label="환불 신청 접수">
            <label>
              결제 주문
              <select name="orderId">
                {orders.map((o) => (
                  <option value={o.id} key={o.id}>
                    {o.course_title} · {o.amount.toLocaleString()}원 ·{" "}
                    {o.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              신청 사유
              <textarea name="reason" required minLength={5} maxLength={1500} />
            </label>
          </ActionForm>
        ) : (
          <p className="empty-state">
            새로 환불 신청할 수 있는 결제 완료 주문이 없습니다.
          </p>
        )}
        <div className="stack">
          {requests.map((r) => (
            <section className="info-card" key={r.id}>
              <h2>{r.course_title}</h2>
              <p>
                접수{" "}
                {new Date(r.created_at).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}
              </p>
              <p>
                상태:{" "}
                {
                  {
                    requested: "접수",
                    reviewing: "확인 중",
                    completed: "환불 완료",
                    rejected: "처리 불가 안내",
                  }[r.status as string]
                }
              </p>
              <p>
                수강 시작 {r.started_lessons}/{r.total_lessons}차시 · 접수 당시
                예상 환불액 {r.estimated_amount.toLocaleString()}원
              </p>
              <p>
                예상 금액은 확정 금액이 아니며 법정 환불 사유와 기관 귀책 여부를
                함께 확인합니다.
              </p>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.reason}</p>
              {r.response && (
                <p className="alert" style={{ whiteSpace: "pre-wrap" }}>
                  기관 답변: {r.response}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </MyPageShell>
  );
}
