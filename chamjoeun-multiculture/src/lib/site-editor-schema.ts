import { z } from "zod";

export const editorPages = [
  ["/", "메인"],
  ["/about", "기관소개"],
  ["/business", "주요사업"],
  ["/support", "정착지원"],
  ["/courses", "교육과정 안내"],
  ["/news", "기관소식 안내"],
  ["/contact", "문의 안내"],
  ["/preview/korean-culture", "한국 문화 읽기 맛보기"],
  ["/terms", "이용약관"],
  ["/privacy", "개인정보 처리방침"],
] as const;
export const editablePath = (path: string) =>
  editorPages.some(([p]) => p === path);
export const safeVideo = (value: string) =>
  (/^\/media\/[\w./-]+\.mp4$/.test(value) && !value.includes("..")) ||
  /^\/api\/site-media\/[a-f0-9-]{36}$/.test(value);
const color = z.string().regex(/^#[\da-f]{6}$/i);
export const safeLink = (value: string) =>
  /^\/(?!\/)[^\s\\]*$/.test(value) ||
  /^https:\/\/[^\s\\]+$/i.test(value) ||
  /^(mailto:[^\s<>]+@[^\s<>]+|tel:\+?[\d -]+)$/.test(value);
export const safeImage = (value: string) =>
  (/^\/images\/[\w./-]+$/.test(value) && !value.includes("..")) ||
  /^\/api\/site-media\/[a-f0-9-]{36}$/.test(value);
const styles = z
  .object({
    color: color.optional(),
    backgroundColor: color.optional(),
    fontSize: z.number().int().min(12).max(96).optional(),
    fontWeight: z.enum(["400", "500", "600", "700", "800"]).optional(),
    textAlign: z.enum(["left", "center", "right"]).optional(),
    paddingBlock: z.number().int().min(0).max(180).optional(),
    gap: z.number().int().min(0).max(100).optional(),
    borderRadius: z.number().int().min(0).max(80).optional(),
    objectFit: z.enum(["cover", "contain"]).optional(),
    columns: z.number().int().min(1).max(4).optional(),
    backgroundImage: z.string().refine(safeImage).optional(),
  })
  .strict();
export const elementEditSchema = z
  .object({
    text: z.string().max(12000).optional(),
    src: z.string().refine(safeImage).optional(),
    alt: z.string().max(300).optional(),
    href: z.string().refine(safeLink).optional(),
    hidden: z.boolean().optional(),
    order: z.number().int().min(-100).max(100).optional(),
    style: styles.optional(),
    mobile: styles.optional(),
  })
  .strict();
export type ElementEdit = z.infer<typeof elementEditSchema>;
export const blockSchema = z
  .object({
    id: z.uuid(),
    title: z.string().max(200),
    body: z.string().max(8000),
    image: z.string().refine((v) => !v || safeImage(v)),
    alt: z.string().max(300),
    link: z.string().refine((v) => !v || safeLink(v)),
    linkText: z.string().max(80),
    layout: z.enum(["text", "image-left", "image-right", "banner"]),
    background: color,
    color,
    hidden: z.boolean(),
  })
  .strict();
export type EditorBlock = z.infer<typeof blockSchema>;
export const pageEditSchema = z
  .object({
    elements: z
      .record(z.string().regex(/^[\w:./-]{1,240}$/), elementEditSchema)
      .refine((v) => Object.keys(v).length <= 800),
    blocks: z.array(blockSchema).max(30),
  })
  .strict();
export const editorConfigSchema = z
  .object({
    pages: z.record(z.string().refine(editablePath), pageEditSchema),
    shared: z
      .record(z.string().regex(/^[\w:./-]{1,240}$/), elementEditSchema)
      .refine((v) => Object.keys(v).length <= 200),
    theme: z
      .object({
        blue: color.optional(),
        navy: color.optional(),
        ink: color.optional(),
        muted: color.optional(),
        font: z.enum(["sans", "serif"]).optional(),
      })
      .strict(),
  })
  .strict();
export type EditorConfig = z.infer<typeof editorConfigSchema>;
export type PageEdit = z.infer<typeof pageEditSchema>;
export const emptyEditorConfig = (): EditorConfig => ({
  pages: {},
  shared: {},
  theme: {},
});
export type EditorRevision = {
  id: string;
  at: string;
  by: string;
  config: EditorConfig;
};
export type EditorDocument = {
  revision: string;
  draft: EditorConfig;
  published: EditorConfig;
  history: EditorRevision[];
  publishedAt?: string;
};
export const emptyEditorDocument = (): EditorDocument => ({
  revision: "initial",
  draft: emptyEditorConfig(),
  published: emptyEditorConfig(),
  history: [],
});
