import "server-only";
import { query } from "@/lib/db";
import { commerceData, paymentConfiguration } from "@/lib/commerce-schema";
export async function courseSaleReadiness(id: string, value: unknown) {
  const c = commerceData(value);
  const [s] = await query(
    "SELECT count(*)::int total,count(*) FILTER(WHERE video_status='ready' AND video_key IS NOT NULL AND duration_seconds>0)::int ready FROM lessons WHERE course_id=$1",
    [id],
  );
  const enough =
    s.total > 0 &&
    s.total === s.ready &&
    (!c.plannedLessons || s.total >= c.plannedLessons);
  return {
    enabled: c.saleEnabled && enough,
    total: s.total as number,
    ready: s.ready as number,
    reason: !c.saleEnabled
      ? "수강신청 준비 중입니다."
      : !enough
        ? "본강의 준비가 끝난 뒤 수강신청이 열립니다."
        : "",
  };
}
/**
 * PG review: with Toss *test* keys (no real charge), any signed-in member may
 * open the test payment window even before the course is ready for sale.
 * Live keys keep the full readiness check for everyone.
 */
export async function canReviewTestCheckout(user: {
  id: string;
  role: string;
}) {
  void user;
  return paymentConfiguration().mode === "test";
}
