"use client";
import { useState } from "react";
import { createCheckout } from "@/app/payment-actions";
import { policyVersion } from "@/lib/commerce-schema";
type TossWindow = Window & {
  TossPayments?: (key: string) => {
    payment: (options: { customerKey: string }) => {
      requestPayment: (options: unknown) => Promise<void>;
    };
  };
};
export function CheckoutButton({
  courseId,
  amount,
  disabledReason,
}: {
  courseId: string;
  amount: number;
  disabledReason?: string;
}) {
  const [terms, setTerms] = useState(false),
    [refund, setRefund] = useState(false),
    [digital, setDigital] = useState(false);
  const [method, setMethod] = useState<"CARD" | "MOBILE_PHONE">("CARD");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="checkout-actions">
      <fieldset className="purchase-consents">
        <legend>구매 전 확인 (필수)</legend>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
          />
          <span>
            상품 내용·금액·수강기간 및{" "}
            <a href="/terms" target="_blank" rel="noopener noreferrer">
              이용약관
            </a>
            을 확인했습니다.
          </span>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={refund}
            onChange={(e) => setRefund(e.target.checked)}
          />
          <span>
            <a href="/refund" target="_blank" rel="noopener noreferrer">
              취소·환불 기준
            </a>
            과 신청 방법을 확인했습니다.
          </span>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={digital}
            onChange={(e) => setDigital(e.target.checked)}
          />
          <span>
            결제 승인 후 디지털콘텐츠가 즉시 제공되며, 재생을 시작한 차시의
            청약철회가 제한될 수 있음을 확인했습니다. 무료 맛보기와 미제공 부분
            및 법정 환불 권리는 보장됩니다.
          </span>
        </label>
      </fieldset>
      <fieldset className="purchase-methods">
        <legend>결제 수단</legend>
        <label className="checkbox">
          <input
            type="radio"
            name="payMethod"
            value="CARD"
            checked={method === "CARD"}
            onChange={() => setMethod("CARD")}
          />
          <span>신용·체크카드</span>
        </label>
        <label className="checkbox">
          <input
            type="radio"
            name="payMethod"
            value="MOBILE_PHONE"
            checked={method === "MOBILE_PHONE"}
            onChange={() => setMethod("MOBILE_PHONE")}
          />
          <span>휴대폰 결제</span>
        </label>
        {method === "MOBILE_PHONE" && (
          <small className="muted">
            휴대폰 결제는 통신사별 월 이용 한도가 있으며, 결제한 달이 지나면
            결제 취소 대신 별도 환불로 처리됩니다.
          </small>
        )}
      </fieldset>
      {disabledReason && (
        <p className="alert" role="status">
          {disabledReason}
        </p>
      )}
      <button
        className="button primary"
        disabled={busy || !!disabledReason || !terms || !refund || !digital}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const result = await createCheckout(courseId, {
              terms,
              refund,
              digital,
              version: policyVersion,
              amount,
            });
            if ("error" in result) {
              setError(result.error ?? "결제 준비 중입니다.");
              return;
            }
            if (!(window as TossWindow).TossPayments)
              await new Promise<void>((resolve, reject) => {
                const script = document.createElement("script");
                script.src = "https://js.tosspayments.com/v2/standard";
                script.onload = () => resolve();
                script.onerror = () =>
                  reject(new Error("결제창을 불러오지 못했습니다."));
                document.head.appendChild(script);
              });
            const payment = (window as TossWindow).TossPayments!(
              result.clientKey,
            ).payment({ customerKey: result.customerKey });
            await payment.requestPayment({
              method,
              amount: { currency: "KRW", value: result.amount },
              orderId: result.orderId,
              orderName: result.title,
              successUrl: `${result.base}/api/payments/confirm`,
              failUrl: `${result.base}/api/payments/fail`,
              customerEmail: result.email,
              customerName: result.name,
            });
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "결제를 진행하지 못했습니다.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy
          ? "결제 준비 중…"
          : `${amount.toLocaleString()}원 ${method === "CARD" ? "카드결제" : "휴대폰결제"}`}
      </button>
      {error && (
        <p className="alert error" role="alert" style={{ marginTop: 15 }}>
          {error}
        </p>
      )}
    </div>
  );
}
