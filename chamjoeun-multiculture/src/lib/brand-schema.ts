import { z } from "zod";
import { safeImage, safeLink, safeVideo } from "./site-editor-schema.ts";
import { navigation as defaultNavigation } from "./navigation.ts";

export type LinkItem = [label: string, href: string];
export type NavGroup = { title: string; href: string; items: LinkItem[] };
export type BrandSettings = {
  siteTitle: string;
  siteDescription: string;
  tagline: string;
  logo: string;
  favicon: string;
  ogImage: string;
  heroVideo: string;
  heroPoster: string;
  institutionFilm: string;
  mainLinks: LinkItem[];
  navigation: NavGroup[];
  footerLinks: LinkItem[];
  copyright: string;
};

export const defaultBrand: BrandSettings = {
  siteTitle: "참조은다문화(주) | 배움에서 정착까지",
  siteDescription:
    "평생교육, 민간자격과정, 지역사회서비스, 도서납품과 외국인의 안정적인 정착을 연결합니다.",
  tagline: "외국인의 안정적인 정착과 교육을 지원하는 전문기관",
  logo: "/images/logo.png",
  favicon: "",
  ogImage: "",
  heroVideo: "/media/hero-navy.mp4",
  heroPoster: "/images/hero-video-poster.jpg",
  institutionFilm: "/media/institution-film.mp4",
  mainLinks: [
    // 상단 탭은 전체 메뉴(navigation)의 그룹 순서·이름과 같게 둔다.
    // 협력·문의는 상단 탭 없이 메뉴를 펼쳤을 때 마지막 열에만 표시된다.
    ["기관소개", "/about"],
    ["주요사업", "/business"],
    ["이민자 정착·사회통합", "/support"],
    ["온라인강의실(LMS)", "/courses"],
    ["기관소식", "/news"],
  ],
  navigation: defaultNavigation.map((g) => ({
    title: g.title,
    href: g.href,
    items: g.items.map(([label, href]) => [label, href] as LinkItem),
  })),
  footerLinks: [
    ["주요사업", "/business"],
    ["온라인교육", "/courses"],
    ["기관소식·자료실", "/news"],
    ["사업제휴·교육문의", "/contact"],
  ],
  copyright: "© 2026 CHAMJOEUN MULTICULTURE.",
};

const label = z.string().trim().min(1).max(40);
const link = z.string().trim().max(300).refine(safeLink);
const linkItem = z.tuple([label, link]);
const optionalImage = z
  .string()
  .trim()
  .refine((v) => !v || safeImage(v));
const optionalVideo = z
  .string()
  .trim()
  .refine((v) => !v || safeVideo(v));

export const brandSchema = z
  .object({
    siteTitle: z.string().trim().min(2).max(80),
    siteDescription: z.string().trim().max(300),
    tagline: z.string().trim().max(80),
    logo: optionalImage,
    favicon: optionalImage,
    ogImage: optionalImage,
    heroVideo: optionalVideo,
    heroPoster: optionalImage,
    institutionFilm: optionalVideo,
    mainLinks: z.array(linkItem).min(1).max(10),
    navigation: z
      .array(
        z.object({
          title: label,
          href: link,
          items: z.array(linkItem).max(12),
        }),
      )
      .max(10),
    footerLinks: z.array(linkItem).max(12),
    copyright: z.string().trim().max(120),
  })
  .strict();

/** Merge stored values over defaults so new fields keep working after upgrades. */
export function mergeBrand(stored: unknown): BrandSettings {
  if (!stored || typeof stored !== "object") return defaultBrand;
  const merged = { ...defaultBrand, ...(stored as Partial<BrandSettings>) };
  const parsed = brandSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaultBrand;
}

/** "라벨 | 주소" per line. */
export function parseLinks(text: string): LinkItem[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [labelText, ...rest] = line.split("|");
      return [labelText.trim(), rest.join("|").trim()] as LinkItem;
    });
}
export const formatLinks = (links: LinkItem[]) =>
  links.map(([l, h]) => `${l} | ${h}`).join("\n");

/** Group line "제목 | 주소", item line "- 라벨 | 주소". */
export function parseNavigation(text: string): NavGroup[] {
  const groups: NavGroup[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("-")) {
      const group = groups.at(-1);
      if (!group)
        throw new Error("첫 줄은 '-' 없이 메뉴 묶음 제목이어야 합니다.");
      group.items.push(...parseLinks(line.slice(1)));
    } else {
      const [[title, href]] = parseLinks(line);
      groups.push({ title, href, items: [] });
    }
  }
  return groups;
}
export const formatNavigation = (groups: NavGroup[]) =>
  groups
    .map((g) =>
      [
        `${g.title} | ${g.href}`,
        ...g.items.map(([l, h]) => `- ${l} | ${h}`),
      ].join("\n"),
    )
    .join("\n\n");
