import { requireAdmin } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { MediaField } from "@/components/media-field";
import { brandSettings } from "@/lib/brand";
import { formatLinks, formatNavigation } from "@/lib/brand-schema";
import { saveBrand } from "./actions";

export default async function Page() {
  await requireAdmin();
  const b = await brandSettings();
  return (
    <>
      <h2 className="section-title">로고·메뉴·대표 영상</h2>
      <p className="muted">
        여기서 바꾼 내용은 로그인·마이페이지·과정 상세를 포함한 모든 페이지에
        적용됩니다. 각 페이지 본문 글·사진은 화면·디자인 편집에서 바꿉니다.
      </p>
      <ActionForm action={saveBrand} label="저장하고 반영">
        <section className="info-card">
          <h3>사이트 기본</h3>
          <label>
            사이트 제목 (브라우저 탭·검색 결과)
            <input
              name="siteTitle"
              defaultValue={b.siteTitle}
              required
              maxLength={80}
            />
          </label>
          <label>
            사이트 설명 (카카오톡·검색 미리보기)
            <textarea
              name="siteDescription"
              defaultValue={b.siteDescription}
              maxLength={300}
              rows={2}
            />
          </label>
          <label>
            머리글·바닥글 한 줄 소개
            <input name="tagline" defaultValue={b.tagline} maxLength={80} />
          </label>
          <label>
            저작권 문구
            <input
              name="copyright"
              defaultValue={b.copyright}
              maxLength={120}
            />
          </label>
        </section>
        <section className="info-card">
          <h3>이미지</h3>
          <MediaField name="logo" label="로고" defaultValue={b.logo} />
          <MediaField
            name="favicon"
            label="파비콘 (브라우저 탭 아이콘, 정사각형 PNG 권장)"
            defaultValue={b.favicon}
          />
          <MediaField
            name="ogImage"
            label="공유 이미지 (카카오톡 링크 미리보기, 1200×630 권장)"
            defaultValue={b.ogImage}
          />
        </section>
        <section className="info-card">
          <h3>메인 영상</h3>
          <MediaField
            name="heroVideo"
            kind="video"
            label="기관 소개 영상 (메인 상단 재생 버튼)"
            defaultValue={b.heroVideo}
          />
          <MediaField
            name="heroPoster"
            label="소개 영상 대기 이미지"
            defaultValue={b.heroPoster}
          />
          <MediaField
            name="institutionFilm"
            kind="video"
            label="온라인 교육 소개 샘플 영상"
            defaultValue={b.institutionFilm}
          />
        </section>
        <section className="info-card">
          <h3>메뉴</h3>
          <label>
            상단 메뉴 (한 줄에 &quot;이름 | 주소&quot;)
            <textarea
              name="mainLinks"
              rows={7}
              defaultValue={formatLinks(b.mainLinks)}
            />
          </label>
          <label>
            전체 메뉴 (묶음 제목은 &quot;이름 | 주소&quot;, 하위 항목은 &quot;-
            이름 | 주소&quot;)
            <textarea
              name="navigation"
              rows={16}
              defaultValue={formatNavigation(b.navigation)}
            />
          </label>
          <label>
            바닥글 바로가기 (한 줄에 &quot;이름 | 주소&quot;)
            <textarea
              name="footerLinks"
              rows={5}
              defaultValue={formatLinks(b.footerLinks)}
            />
          </label>
          <p className="muted">
            주소 예: /about, /news?category=공지사항, https://...,
            tel:051-558-5629
          </p>
        </section>
      </ActionForm>
    </>
  );
}
