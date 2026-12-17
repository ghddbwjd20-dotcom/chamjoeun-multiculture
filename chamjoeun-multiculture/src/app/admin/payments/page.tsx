import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { ActionForm } from "@/components/form";
import { refundOrder, reconcileOrder, respondRefund } from "./actions";
import { AdminStatus } from "@/components/admin-status";
const refundStatusName: Record<string, string> = {
  requested: "접수",
  reviewing: "확인 중",
  completed: "환불 완료",
  rejected: "처리 불가 안내",
};
export default async function Page() {
  await requireAdmin();
  const orders = await query(
    "SELECT o.*,u.name,u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 100",
  );
  const requests = await query(
    "SELECT r.*,u.name,o.course_title,o.amount FROM refund_requests r JOIN users u ON u.id=r.user_id JOIN orders o ON o.id=r.order_id ORDER BY r.created_at DESC LIMIT 100",
  );
  return (
    <>
      <h2 className="section-title">결제·환불 관리</h2>
      <p>
        <a className="button outline" href="/api/admin/export/payments">
          결제내역 CSV 내려받기
        </a>
      </p>
      <h3>회원 환불 신청</h3>
      <div className="stack">
        {requests.map((r) => (
          <section className="info-card" key={r.id}>
            <h3>
              {r.course_title} · {r.name}
            </h3>
            <p>
              <span className="badge">
                {refundStatusName[r.status as string] ?? r.status}
              </span>{" "}
              · 수강 시작 {r.started_lessons}/{r.total_lessons}차시 · 예상{" "}
              {r.estimated_amount.toLocaleString()}원 / 결제{" "}
              {r.amount.toLocaleString()}원
            </p>
            <p style={{ whiteSpace: "pre-wrap" }}>{r.reason}</p>
            {r.status !== "completed" && (
              <ActionForm action={respondRefund} label="처리 안내 저장">
                <input type="hidden" name="id" value={r.id} />
                <label>
                  상태
                  <select
                    name="status"
                    defaultValue={
                      r.status === "rejected" ? "rejected" : "reviewing"
                    }
                  >
                    <option value="reviewing">확인 중</option>
                    <option value="rejected">처리 불가 안내</option>
                  </select>
                </label>
                <label>
                  회원 안내
                  <textarea
                    name="response"
                    required
                    minLength={5}
                    maxLength={2000}
                    defaultValue={r.response}
                  />
                </label>
              </ActionForm>
            )}
          </section>
        ))}
      </div>
      {!process.env.TOSS_SECRET_KEY && (
        <p className="alert">
          토스페이먼츠 서버키가 설정되지 않았습니다. 실제 승인·취소는 실행하지
          않습니다.
        </p>
      )}
      <div className="stack" style={{ marginTop: 25 }}>
        {orders.map((o) => (
          <section className="info-card" key={o.id}>
            <AdminStatus value={o.status} />
            <h3 style={{ marginTop: 15 }}>{o.course_title}</h3>
            <p>
              {o.name} · {o.email} · {o.amount.toLocaleString()}원<br />
              주문번호 {o.id}
              {o.payment_mode === "test" ? " · 테스트 결제" : ""}
            </p>
            <div className="split" style={{ marginTop: 20 }}>
              <ActionForm action={reconcileOrder} label="PG 상태 다시 조회">
                <input name="id" type="hidden" value={o.id} />
              </ActionForm>
              {o.status === "paid" && (
                <ActionForm
                  action={refundOrder}
                  label="입력 금액 환불·수강권 종료"
                >
                  <input name="id" type="hidden" value={o.id} />
                  <label>
                    환불 금액 (원)
                    <input
                      name="amount"
                      type="number"
                      min={1}
                      max={o.amount - o.refunded_amount}
                      defaultValue={o.amount - o.refunded_amount}
                      required
                    />
                  </label>
                  <label>
                    취소 사유
                    <input
                      name="reason"
                      minLength={5}
                      maxLength={200}
                      required
                    />
                  </label>
                  <label className="checkbox">
                    <input name="confirm" type="checkbox" required />
                    <span>
                      환불 금액·사유와 해당 과정 수강 종료를 확인했습니다.
                    </span>
                  </label>
                </ActionForm>
              )}
            </div>
          </section>
        ))}
        {!orders.length && (
          <p className="muted">등록된 결제 내역이 없습니다.</p>
        )}
      </div>
    </>
  );
}
