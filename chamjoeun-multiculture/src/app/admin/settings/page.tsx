import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { contactSettings } from "@/lib/site-settings";
import { ActionForm } from "@/components/form";
import { MediaField } from "@/components/media-field";
import { Modal } from "@/components/modal";
import {
  saveContact,
  savePromotion,
  updatePromotion,
  hidePromotion,
  showPromotion,
  deletePromotion,
} from "./actions";
function kstInput(value: Date | string) {
  // datetime-local value in Korea time (YYYY-MM-DDTHH:mm)
  return new Date(new Date(value).getTime() + 9 * 3600 * 1000)
    .toISOString()
    .slice(0, 16);
}
type Promotion = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string;
  starts_at: Date;
  ends_at: Date;
  active: boolean;
  image: string | null;
};
function PromotionFields({ p }: { p?: Promotion }) {
  return (
    <>
      <label>
        유형
        <select name="kind" defaultValue={p?.kind ?? "banner"}>
          <option value="banner">안내 배너</option>
          <option value="popup">팝업</option>
        </select>
      </label>
      <label>
        제목
        <input name="title" maxLength={100} required defaultValue={p?.title} />
      </label>
      <label>
        내용
        <textarea name="body" maxLength={1000} defaultValue={p?.body} />
      </label>
      <label>
        내부 연결 주소
        <input name="href" defaultValue={p?.href ?? "/news"} required />
      </label>
      <MediaField
        name="image"
        label="이미지 (선택, 팝업은 본문 위·배너는 제목 앞에 표시)"
        defaultValue={p?.image ?? ""}
      />
      <label>
        노출 시작 (한국시간)
        <input
          name="starts_at"
          type="datetime-local"
          required
          defaultValue={p ? kstInput(p.starts_at) : undefined}
        />
      </label>
      <label>
        노출 종료 (한국시간)
        <input
          name="ends_at"
          type="datetime-local"
          required
          defaultValue={p ? kstInput(p.ends_at) : undefined}
        />
      </label>
      <label className="checkbox">
        <input name="active" type="checkbox" defaultChecked={p?.active} />
        <span>지정 기간에 노출</span>
      </label>
    </>
  );
}
export default async function Page() {
  await requireAdmin();
  const c = await contactSettings();
  const promotions = await query<Promotion>(
    "SELECT * FROM site_promotions ORDER BY starts_at DESC LIMIT 50",
  );
  return (
    <>
      <h2 className="section-title">기관 기본정보·배너·팝업</h2>
      <div className="split">
        <section className="info-card">
          <h3>기관 기본정보</h3>
          <ActionForm action={saveContact} label="기관정보 저장">
            {[
              ["legalName", "사업자등록증상 법인·상호명"],
              ["name", "기관명"],
              ["phone", "대표전화"],
              ["mobile", "추가 연락처 (휴대전화)"],
              ["email", "이메일"],
              ["address", "주소"],
              ["privacyOfficer", "개인정보 보호책임자"],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  defaultValue={c[key as keyof typeof c]}
                  required={key !== "mobile"}
                />
              </label>
            ))}
            <h4>결제 심사용 사업자 정보</h4>
            <p className="muted">
              사업자등록증과 동일하게 입력해 주세요. 저장하면 푸터에 표시됩니다.
            </p>
            <label>
              대표자명
              <input
                name="representative"
                maxLength={60}
                defaultValue={c.representative}
              />
            </label>
            <label>
              사업자등록번호
              <input
                name="businessNumber"
                maxLength={12}
                placeholder="000-00-00000"
                defaultValue={c.businessNumber}
              />
            </label>
            <label>
              통신판매업 신고번호 (해당 시)
              <input
                name="salesRegistration"
                maxLength={80}
                defaultValue={c.salesRegistration}
              />
            </label>
            <label>
              취소·환불 안내
              <textarea
                name="refundPolicy"
                rows={7}
                maxLength={6000}
                defaultValue={c.refundPolicy}
                placeholder="기관에서 확정한 신청 방법, 수강 시작 전후 환불 기준, 처리 절차를 입력해 주세요."
              />
            </label>
            <p className="muted">
              저장한 환불 안내는 이용약관과 유료 과정 상세에 표시됩니다.
            </p>
          </ActionForm>
        </section>
        <section className="info-card">
          <h3>배너·팝업 등록</h3>
          <ActionForm action={savePromotion} label="등록" resetOnSuccess>
            <PromotionFields />
          </ActionForm>
        </section>
      </div>
      <div className="stack" style={{ marginTop: 35 }}>
        {promotions.map((p) => (
          <div className="info-card" key={p.id}>
            <h3>{p.title}</h3>
            {p.image && (
              <img
                src={p.image}
                alt=""
                style={{ maxWidth: 200, borderRadius: 8 }}
              />
            )}
            <p>
              {p.kind === "popup" ? "팝업" : "안내 배너"} ·{" "}
              {p.active ? "활성" : "중지"} ·{" "}
              {new Date(p.starts_at).toLocaleString("ko-KR", {
                timeZone: "Asia/Seoul",
              })}{" "}
              ~{" "}
              {new Date(p.ends_at).toLocaleString("ko-KR", {
                timeZone: "Asia/Seoul",
              })}
            </p>
            <div className="row-actions">
              {p.active ? (
                <ActionForm action={hidePromotion} label="노출 중지" compact>
                  <input name="id" type="hidden" value={p.id} />
                </ActionForm>
              ) : (
                <ActionForm action={showPromotion} label="다시 켜기" compact>
                  <input name="id" type="hidden" value={p.id} />
                </ActionForm>
              )}
              <Modal
                label="수정·삭제"
                title="배너·팝업 수정"
                buttonClassName="button outline small"
              >
                <ActionForm action={updatePromotion} label="수정 저장">
                  <input name="id" type="hidden" value={p.id} />
                  <PromotionFields p={p} />
                </ActionForm>
                <ActionForm action={deletePromotion} label="배너·팝업 삭제">
                  <input name="id" type="hidden" value={p.id} />
                  <label className="checkbox">
                    <input name="confirm" type="checkbox" required />
                    <span>이 배너·팝업을 완전히 삭제합니다.</span>
                  </label>
                </ActionForm>
              </Modal>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
