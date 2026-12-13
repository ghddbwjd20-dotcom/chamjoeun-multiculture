import type { Metadata } from "next";
import Link from "next/link";
import { PageHeading } from "@/components/page-heading";

export const metadata: Metadata = { title: "한국 문화 읽기 소개 영상" };

export default function Page() {
  return (
    <>
      <PageHeading
        eyebrow="FREE PREVIEW"
        title="한국 문화 읽기"
        description="예비 한국어교원과 다문화 사회 전문가를 위한 과정 소개·맛보기 영상입니다."
      />
      <div className="container content">
        <section className="info-card">
          <h2>무료 소개·맛보기</h2>
          <p>강사: 참조은다문화 대표 배경숙</p>
          <video
            controls
            playsInline
            preload="metadata"
            src="/api/previews/korean-culture"
            aria-label="한국 문화 읽기 무료 소개 영상"
            style={{ display: "block", width: "100%", aspectRatio: "16 / 9", background: "#111", borderRadius: 12, marginTop: 24 }}
          >
            브라우저에서 영상 재생을 지원하지 않습니다.
          </video>
          <p className="muted" style={{ marginTop: 16 }}>
            이 페이지는 소개 영상만 제공합니다. 유료 과정 구매나 수강 신청은 진행하지 않습니다.
          </p>
        </section>
        <section className="info-card" style={{ marginTop: 24 }}>
          <h2>과정 안내</h2>
          <p>본과정은 주당 약 30분씩 3차시, 총 10주·30차시 구성으로 준비 중입니다.</p>
          <p>과정 문의: 051-558-5629 · 010-8633-5629</p>
          <p>이메일: <a href="mailto:chamjoeund@gmail.com">chamjoeund@gmail.com</a></p>
          <p>상담 시간: 월~금 09:00~18:00</p>
          <Link className="text-link" href="/courses">교육과정 목록으로 →</Link>
        </section>
      </div>
    </>
  );
}
