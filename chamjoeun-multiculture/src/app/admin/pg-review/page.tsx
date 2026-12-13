import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { contactSettings } from "@/lib/site-settings";
import { query } from "@/lib/db";
import { paymentConfiguration, commerceData } from "@/lib/commerce-schema";
import { courseSaleReadiness } from "@/lib/commerce";
import { mailConfigured } from "@/lib/mail";
import type { Course } from "@/lib/data";
export default async function Page() {
  await requireAdmin();
  const c = await contactSettings(),
    payment = paymentConfiguration();
  const courses = await query<Course>(
    "SELECT id,slug,title,price,status,commerce FROM courses WHERE price>0 AND status<>'archived' ORDER BY created_at DESC",
  );
  const entries = await Promise.all(
    courses.map(async (course) => ({
      ...course,
      readiness: await courseSaleReadiness(course.id, course.commerce),
    })),
  );
  const checks: [string, boolean, string][] = [
    [
      "사업자 필수 정보",
      !!(
        c.legalName &&
        c.representative &&
        c.businessNumber &&
        c.salesRegistration &&
        c.address &&
        c.email &&
        c.phone
      ),
      "상호·대표자·사업자번호·통신판매번호·주소·연락처",
    ],
    [
      "환불 기준",
      !!c.refundPolicy,
      "상품 상세·주문서·독립 환불 안내·회원 환불 신청",
    ],
    [
      "공개 유료 상품",
      entries.some((e) => e.status === "published"),
      "확정 가격과 제공 구성 확인",
    ],
    [
      "판매 가능한 본강의",
      entries.some((e) => e.status === "published" && e.readiness.enabled),
      "예정 차시 이상의 본강의가 모두 재생 준비 완료 + 판매 허용",
    ],
    [
      "토스 API 키",
      payment.configured,
      `현재 ${payment.mode === "test" ? "테스트" : payment.mode === "live" ? "운영" : "미연결"} · 키 입력만으로 승인·취소 실검증 완료를 뜻하지 않음`,
    ],
    [
      "토스 웹훅 설정",
      !!process.env.TOSS_WEBHOOK_TOKEN,
      "토큰 설정 후 토스 개발자센터에서 웹훅 등록·재전송 확인 필요",
    ],
    [
      "일반 회원 인증메일",
      mailConfigured(),
      "미연결 시 일반 회원가입·복구가 제한됨. 별도 일반권한 심사 계정 준비 필요",
    ],
    [
      "사이트 HTTPS 주소",
      process.env.APP_URL?.startsWith("https://") ?? false,
      "외부망에서 도메인 접속·인증서·모바일 연결도 직접 확인",
    ],
  ];
  return (
    <>
      <h2>토스페이먼츠 심사 준비</h2>
      <p className="alert">
        {checks.every(([, ok]) => ok)
          ? "필수 설정이 입력되었습니다. 실제 결제·취소 및 심사 제출 전 검증이 필요합니다."
          : "신청 전 보완할 항목이 남아 있습니다. 설정·코드 존재와 심사 완료는 다릅니다."}
      </p>
      <div className="stack">
        {checks.map(([title, ok, detail]) => (
          <section className="info-card" key={title}>
            <h3>
              {ok ? "✓" : "보완 필요 ·"} {title}
            </h3>
            <p>{detail}</p>
          </section>
        ))}
      </div>
      <h2>상품별 본강의 현황</h2>
      {entries.map((e) => (
        <section className="info-card" key={e.id}>
          <h3>
            {e.title} · {e.price.toLocaleString()}원
          </h3>
          <p>
            공개 상태 {e.status} · 계획{" "}
            {commerceData(e.commerce).plannedLessons}차시 / 등록{" "}
            {e.readiness.total} / 준비 완료 {e.readiness.ready} ·{" "}
            {e.readiness.enabled ? "콘텐츠 판매 조건 충족" : e.readiness.reason}
          </p>
          <Link href={`/admin/courses/${e.id}`}>과정·상품 관리 →</Link> ·{" "}
          <Link href={`/courses/${e.slug}`} target="_blank">
            공개 상품 확인 →
          </Link>
        </section>
      ))}
      <h2>가입 후 키 연결·실검증</h2>
      <ol>
        <li>
          고객 명의로 토스페이먼츠 전자결제 이용 신청 및 계약 절차를 진행합니다.
          사업자등록증·통신판매신고증, 정산계좌 등은 토스가 안내한 보안 경로로
          제출합니다.
        </li>
        <li>
          개발자센터에서 결제창형의 같은 환경 클라이언트 키와 시크릿 키를
          발급합니다. 서버의 TOSS_CLIENT_KEY·TOSS_SECRET_KEY에 설정합니다.
          비밀키를 이 화면·채팅·게시판에 올리지 않습니다.
        </li>
        <li>
          테스트 환경에서 주문서 → 결제창 → 승인 → 수강권 → 영수증 → 취소·부분
          환불 → 수강 종료를 검증합니다. 실패·중복 요청도 확인합니다.
        </li>
        <li>
          웹훅은 /api/payments/webhook?token=서버에저장한토큰 주소를
          개발자센터에 등록하고 정상 수신·재시도를 확인합니다. 토큰 포함 주소는
          공개하지 않습니다.
        </li>
        <li>
          기관 담당자가 상품 권리·본강의·교재와 수료증 제공 방법·개인정보 수탁자
          및 국외 처리 조건을 최종 확인합니다. 카드사 승인 이후 운영 키로
          전환하고 소액 실제 승인·취소를 검증합니다.
        </li>
      </ol>
      <h2>심사 담당자에게 전달할 항목</h2>
      <p>
        도메인, 실제 판매 가능한 상품 URL, 일반 회원권한 테스트 계정(ID/PW),
        상품 가격·기간·제공 방법·환불 기준, 사업자 서류와 심사 담당자 연락처.
        관리자 계정은 전달하지 않습니다.
      </p>
      <p>
        <Link href="/admin/settings">사업자 정보 수정</Link> ·{" "}
        <Link href="/admin/payments">환불 관리</Link> ·{" "}
        <Link href="/terms">이용약관</Link> ·{" "}
        <Link href="/privacy">개인정보처리방침</Link> ·{" "}
        <Link href="/refund">환불 안내</Link>
      </p>
      <p>
        <a
          href="https://www.tosspayments.com/blog/articles/semo-7"
          target="_blank"
          rel="noopener noreferrer"
        >
          토스 공식 심사 안내
        </a>{" "}
        ·{" "}
        <a
          href="https://docs.tosspayments.com/guides/v2/payment-window/integration"
          target="_blank"
          rel="noopener noreferrer"
        >
          결제창형 공식 연동 문서
        </a>
      </p>
    </>
  );
}
