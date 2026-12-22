import type { ContactSettings } from "@/lib/site-settings";
export function RefundPolicy({ contact }: { contact: ContactSettings }) {
  return (
    <section className="commerce-policy" id="refund">
      <h2>취소·환불 및 제공 안내</h2>
      <p>
        결제 승인 후 즉시 나의 강의실에서 이용합니다. 수강기간과 구성은 상품
        상세와 주문서에 표시합니다. 무료 맛보기 영상은 구매·환불 계산에 포함하지
        않습니다.
      </p>
      <p>
        수강을 시작하지 않은 경우 결제한 수강료 전액을 환불합니다. 일반적인
        청약철회 기간은 계약내용을 받은 날(공급이 더 늦으면 공급이 시작된
        날)부터 7일이며, 관계 법령에 따른 권리를 제한하지 않습니다.
      </p>
      {contact.refundPolicy ? (
        <p style={{ whiteSpace: "pre-wrap" }}>{contact.refundPolicy}</p>
      ) : (
        <p>
          수강을 시작한 경우 환불액은 결제한 수강료 − 결제한 수강료 × (수강한
          차시 ÷ 총 차시)입니다. 위약금은 없으며 환불액의 10원 미만은 버립니다.
          재생을 시작하거나 내려받은 차시를 수강한 차시로 계산하고 무료 맛보기는
          제외합니다.
        </p>
      )}
      <p>
        디지털콘텐츠 제공이 시작된 부분은 청약철회가 제한될 수 있으나, 아직
        제공되지 않은 구분 가능한 부분과 법정 환불 권리는 보장합니다. 표시·광고
        또는 계약과 다르게 제공된 경우 공급일로부터 3개월 이내, 그 사실을 안
        날부터 30일 이내 청약철회를 신청할 수 있습니다. 기관 귀책으로 제공하지
        못한 잔여 부분은 전액 환불하며 법령에서 더 유리한 기준을 정한 경우 그
        기준을 따릅니다.
      </p>
      <p>
        신청: 마이페이지 → 환불 신청, 이메일{" "}
        <a href={`mailto:${contact.email}`}>{contact.email}</a>, 전화{" "}
        <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>
          {contact.phone}
        </a>
        . 신청일로부터 3영업일 이내에 처리하며, 확인이 필요한 경우 진행 상황을
        안내합니다. 카드는 원 결제 승인 취소로 처리합니다. 휴대폰 결제는 결제한
        달에는 결제 취소로, 달이 지난 뒤에는 기관이 별도로 환불합니다.
        결제수단별 실제 입금·한도 복구 일정은 카드사·통신사·금융기관에 따라
        달라질 수 있습니다.
      </p>
      <p>
        고객센터 {contact.phone}
        {contact.mobile ? ` / ${contact.mobile}` : ""} · {contact.email} · 평일
        09:00~18:00 (토·일·공휴일 제외)
      </p>
    </section>
  );
}
