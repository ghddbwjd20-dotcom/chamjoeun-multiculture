import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { contactSettings } from "@/lib/site-settings";
import { commerceData, paymentConfiguration } from "@/lib/commerce-schema";
import { courseSaleReadiness, canReviewTestCheckout } from "@/lib/commerce";
import { CheckoutButton } from "@/components/checkout-button";
import { RefundPolicy } from "@/components/refund-policy";
import { PageHeading } from "@/components/page-heading";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [course] = await query(
    "SELECT * FROM courses WHERE id=$1 AND status='published' AND price>0",
    [id],
  );
  if (!course) notFound();
  const c = commerceData(course.commerce),
    seller = await contactSettings(),
    payments = paymentConfiguration(),
    ready = await courseSaleReadiness(id, course.commerce),
    reviewTest = !ready.enabled && (await canReviewTestCheckout(user));
  return (
    <>
      <PageHeading
        eyebrow="ORDER AND PAYMENT"
        title="주문서 확인"
        description="상품 정보와 취소·환불 안내를 확인한 뒤 결제해 주세요."
      />
      <div className="container content detail-grid">
        <article className="prose">
          <Link href={`/courses/${course.slug}`}>← 상품 상세로</Link>
          <h2>{course.title}</h2>
          <dl className="commerce-facts">
            <dt>강사</dt>
            <dd>{course.instructor}</dd>
            <dt>구성</dt>
            <dd>
              총 {c.plannedLessons || ready.total}차시 · 차시당 약{" "}
              {c.lessonMinutes}분
            </dd>
            <dt>수강기간</dt>
            <dd>결제 승인일부터 {course.duration_days}일</dd>
            <dt>제공 방법</dt>
            <dd>{c.delivery}</dd>
            <dt>교재</dt>
            <dd>{c.materials || "별도 교재 안내 없음"}</dd>
            <dt>수료증</dt>
            <dd>{c.certificate || "상품 상세 기준"}</dd>
          </dl>
          <RefundPolicy contact={seller} />
          <h2>판매자</h2>
          <p>
            {seller.legalName || seller.name} · 대표 {seller.representative}
            <br />
            {seller.address}
            <br />
            사업자등록번호 {seller.businessNumber} · 통신판매업{" "}
            {seller.salesRegistration}
            <br />
            {seller.phone} · {seller.email}
          </p>
        </article>
        <aside className="info-card">
          <h2>결제 금액</h2>
          <p>상품 금액 {course.price.toLocaleString()}원</p>
          <p>별도 서비스 이용료·배송비 0원</p>
          <strong className="course-price">
            최종 {course.price.toLocaleString()}원
          </strong>
          {payments.mode === "test" && (
            <p className="alert">
              테스트 결제 환경입니다. 실제 대금이 청구되지 않습니다.
            </p>
          )}
          {reviewTest && (
            <p className="alert" role="status">
              심사용 테스트 결제: 관리자·심사 계정에만 열려 있습니다. 일반
              회원에게는 &quot;{ready.reason}&quot; 안내가 표시되고 결제할 수
              없습니다.
            </p>
          )}
          <CheckoutButton
            courseId={id}
            amount={course.price}
            disabledReason={
              !ready.enabled && !reviewTest
                ? ready.reason
                : !payments.configured
                  ? "결제 서비스 연결 준비 중입니다. 아직 결제할 수 없습니다."
                  : undefined
            }
          />
        </aside>
      </div>
    </>
  );
}
