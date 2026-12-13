import "server-only";
import { query } from "@/lib/db";
import {
  emptyEditorDocument,
  emptyEditorConfig,
  type EditorConfig,
  type EditorDocument,
} from "@/lib/site-editor-schema";

export async function getEditorDocument(): Promise<EditorDocument> {
  const [row] = await query(
    "SELECT value FROM site_settings WHERE key='visual-editor'",
  );
  return row?.value ?? emptyEditorDocument();
}

export async function getPublishedEditorConfig(): Promise<EditorConfig> {
  const [row] = await query(
    "SELECT value->'published' AS config FROM site_settings WHERE key='visual-editor'",
  );
  return row?.config ?? emptyEditorConfig();
}
