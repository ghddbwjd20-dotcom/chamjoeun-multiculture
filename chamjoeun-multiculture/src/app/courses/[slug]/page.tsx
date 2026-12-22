import Link from "next/link";
import { commerceData } from "@/lib/commerce-schema";
import { courseSaleReadiness } from "@/lib/commerce";
import { RefundPolicy } from "@/components/refund-policy";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import type { Course } from "@/lib/data";
import { PageHeading } from "@/components/page-heading";
import { ActionForm } from "@/components/form";
import { contactSettings } from "@/lib/site-settings";
import { enroll } from "../actions";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [c] = await query<Course>(
    "SELECT * FROM courses WHERE slug=$1 AND status='published'",
    [slug],
  );
  if (!c) notFound();
  const contact = await contactSettings();
  const commerce = commerceData(c.commerce);
  const readiness = await courseSaleReadiness(c.id, c.commerce);
  const lessons = await query(
    "SELECT id,title,duration_seconds FROM lessons WHERE course_id=$1 ORDER BY position",
    [c.id],
  );
  const [instructor] = c.instructor_id
    ? await query<{ name: string; title: string; bio: string; photo: string }>(
        "SELECT name,title,bio,photo FROM instructors WHERE id=$1 AND active",
        [c.instructor_id],
      )
    : [];
  return (
    <>
      <PageHeading
        eyebrow={c.category}
        title={c.title}
        description={c.summary}
      />
      <div className="container content detail-grid">
        <div className="prose">
          {c.image && (
            <img
              className="commerce-cover"
              src={c.image}
              alt={`${c.title} · ${c.summary}`}
            />
          )}
          {c.slug === "korean-culture-reading" && (
            <>
              <section className="commerce-preview">
                <h2>무료 소개·맛보기</h2>
                <video
                  src="/api/previews/korean-culture"
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="한국 문화 읽기 무료 소개 영상"
                />
                <p>소개·맛보기 영상이며 유료 본강의 차시가 아닙니다.</p>
              </section>
            </>
          )}
          <h2>과정 소개</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{c.description || c.summary}</p>
          {c.price > 0 && (
            <dl className="commerce-facts">
              <dt>수강 대상</dt>
              <dd>{commerce.audience || "상품 소개 참고"}</dd>
              <dt>강의 구성</dt>
              <dd>
                총 {commerce.plannedLessons || lessons.length}차시{" "}
                {commerce.lessonMinutes
                  ? `· 차시당 약 ${commerce.lessonMinutes}분`
                  : ""}
              </dd>
              <dt>수강기간</dt>
              <dd>
                {c.price ? "결제 승인 후" : "신청 후"} {c.duration_days}일
              </dd>
              <dt>교재 안내</dt>
              <dd>{commerce.materials || "별도 교재 안내 없음"}</dd>
              <dt>수료증</dt>
              <dd>{commerce.certificate || "수료 기준 충족 시 제공"}</dd>
              <dt>제공 방법</dt>
              <dd>{commerce.delivery}</dd>
            </dl>
          )}
          {c.price > 0 && !readiness.enabled && (
            <p className="alert">
              판매 준비 중입니다. 본강의 등록과 결제 연결이 완료되기 전에는
              결제할 수 없습니다. 현재 안내된 구성은 제공 예정 구성입니다.
            </p>
          )}
          {c.slug === "development-sample" && (
            <section style={{ margin: "30px 0" }}>
              <h2>샘플 영상 미리보기</h2>
              <video
                src="/media/institution-film.mp4"
                poster="/images/learning-space.jpg"
                controls
                playsInline
                preload="metadata"
                style={{
                  width: "100%",
                  aspectRatio: "16/9",
                  background: "#142d49",
                }}
                aria-label="개발 확인용 소개 샘플 영상"
              />
              <p style={{ fontSize: 11, marginTop: 10 }}>
                영상 재생을 확인하기 위한 약 12초의 소개 비주얼입니다. 실제 강의
                콘텐츠가 아닙니다.
              </p>
            </section>
          )}
          <h2>커리큘럼</h2>
          {lessons.length ? (
            <ol className="lesson-list">
              {lessons.map((l, i) => (
                <li key={l.id}>
                  <span>
                    {String(i + 1).padStart(2, "0")}　{l.title}
                  </span>
                  <span>{Math.ceil(l.duration_seconds / 60)}분</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>상세 커리큘럼을 준비하고 있습니다.</p>
          )}
          {instructor && (
            <section className="instructor-profile">
              <h2>강사 소개</h2>
              <div>
                {instructor.photo && (
                  <img src={instructor.photo} alt={`${instructor.name} 강사`} />
                )}
                <div>
                  <h3>
                    {instructor.name}
                    {instructor.title && <small> · {instructor.title}</small>}
                  </h3>
                  {instructor.bio && (
                    <p style={{ whiteSpace: "pre-wrap" }}>{instructor.bio}</p>
                  )}
                </div>
              </div>
            </section>
          )}
          <h2>수료 안내</h2>
          <p>
            실제 시청 구간을 기준으로 진도를 계산합니다. 기본 수료 기준은 과정
            진도 {c.completion_threshold}%이며, 반복 시청과 건너뛴 구간은 중복
            인정하지 않습니다.
          </p>
          {c.price > 0 && (
            <>
              <h2>수강 이용 방법</h2>
              <p>
                로그인 후 결제하면 나의 강의실에서 수강할 수 있습니다. 수강
                기간은 결제일부터 {c.duration_days}일입니다.
              </p>
              <RefundPolicy contact={contact} />
            </>
          )}
        </div>
        <aside className="info-card course-buy-card">
          <span className="badge">{c.price ? "유료과정" : "무료과정"}</span>
          <p className="course-buy-price">
            {c.price ? `${c.price.toLocaleString()}원` : "무료"}
          </p>
          <dl className="course-buy-facts">
            <dt>강사</dt>
            <dd>{c.instructor || "안내 준비 중"}</dd>
            <dt>수강기간</dt>
            <dd>
              {c.price ? "결제 승인 후" : "신청 후"} {c.duration_days}일
            </dd>
            <dt>구성</dt>
            <dd>총 {commerce.plannedLessons || lessons.length}개 차시</dd>
          </dl>
          <div className="course-buy-actions">
            {c.price > 0 ? (
              <Link href={`/checkout/${c.id}`} className="button primary">
                주문서·구매 안내 확인
              </Link>
            ) : (
              <ActionForm action={enroll} label="무료 수강신청">
                <input type="hidden" name="courseId" value={c.id} />
              </ActionForm>
            )}
            <Link href="/contact" className="course-buy-inquiry">
              과정 문의 →
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
