"use server";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/auth";
import { transaction } from "@/lib/db";
import { revalidatePath } from "next/cache";
import {
  editorConfigSchema,
  emptyEditorDocument,
  type EditorDocument,
} from "@/lib/site-editor-schema";

export async function saveEditor(
  input: unknown,
  revision: string,
  operation: "draft" | "publish" | "restore",
  restoreId?: string,
) {
  const user = await requireAdmin();
  if (!["draft", "publish", "restore"].includes(operation))
    return { error: "작업을 확인해 주세요." };
  const parsed = editorConfigSchema.safeParse(input);
  if (!parsed.success || JSON.stringify(parsed.data).length > 1500000)
    return { error: "편집 내용이 올바르지 않거나 너무 큽니다." };
  const result = await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(7042035)");
    const { rows } = await c.query(
      "SELECT value FROM site_settings WHERE key='visual-editor' FOR UPDATE",
    );
    const doc: EditorDocument = rows[0]?.value ?? emptyEditorDocument();
    if (doc.revision !== revision)
      return {
        error:
          "다른 관리자가 먼저 저장했습니다. 현재 화면의 내용을 복사한 뒤 새로고침해 주세요.",
      };
    let config = parsed.data;
    if (operation === "restore") {
      const previous = doc.history.find((h) => h.id === restoreId);
      if (!previous) return { error: "복원할 버전을 찾을 수 없습니다." };
      config = previous.config;
    }
    doc.draft = config;
    doc.revision = randomUUID();
    if (operation === "publish") {
      doc.history = [
        {
          id: randomUUID(),
          at: new Date().toISOString(),
          by: user.name,
          config: doc.published,
        },
        ...doc.history,
      ].slice(0, 15);
      doc.published = config;
      doc.publishedAt = new Date().toISOString();
    }
    await c.query(
      "INSERT INTO site_settings(key,value) VALUES('visual-editor',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()",
      [JSON.stringify(doc)],
    );
    await c.query("INSERT INTO audit_logs(actor_id,action) VALUES($1,$2)", [
      user.id,
      `사이트 편집 ${operation === "publish" ? "공개 반영" : operation === "restore" ? "이전 버전 초안 복원" : "초안 저장"}`,
    ]);
    return { document: doc };
  });
  if ("document" in result) revalidatePath("/", "layout");
  return result;
}
