"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import {
  brandSchema,
  parseLinks,
  parseNavigation,
} from "@/lib/brand-schema";
import type { FormState } from "@/components/form";

export async function saveBrand(
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const admin = await requireAdmin();
  const text = (name: string) => String(form.get(name) ?? "");
  let candidate;
  try {
    candidate = {
      siteTitle: text("siteTitle"),
      siteDescription: text("siteDescription"),
      tagline: text("tagline"),
      logo: text("logo"),
      favicon: text("favicon"),
      ogImage: text("ogImage"),
      heroVideo: text("heroVideo"),
      heroPoster: text("heroPoster"),
      institutionFilm: text("institutionFilm"),
      mainLinks: parseLinks(text("mainLinks")),
      navigation: parseNavigation(text("navigation")),
      footerLinks: parseLinks(text("footerLinks")),
      copyright: text("copyright"),
    };
  } catch (error) {
    return { error: (error as Error).message };
  }
  const parsed = brandSchema.safeParse(candidate);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "");
    const names: Record<string, string> = {
      siteTitle: "사이트 제목(2~80자)",
      mainLinks: "상단 메뉴",
      navigation: "전체 메뉴",
      footerLinks: "바닥글 링크",
      logo: "로고",
      favicon: "파비콘",
      ogImage: "공유 이미지",
      heroVideo: "메인 소개 영상",
      heroPoster: "영상 대기 이미지",
      institutionFilm: "교육 소개 영상",
    };
    return {
      error: `${names[field] ?? "입력값"}을 확인해 주세요. 링크는 /로 시작하는 내부 주소, https 주소, tel:, mailto:만 쓸 수 있습니다.`,
    };
  }
  await transaction(async (c) => {
    await c.query(
      "INSERT INTO site_settings(key,value) VALUES('brand',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()",
      [JSON.stringify(parsed.data)],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action) VALUES($1,'브랜드·메뉴 변경')",
      [admin.id],
    );
  });
  revalidatePath("/", "layout");
  return { success: "저장했습니다. 모든 페이지에 바로 반영됩니다." };
}
