import { requireAdmin } from "@/lib/auth";
import { getEditorDocument } from "@/lib/site-editor";
import { SiteEditor } from "@/components/site-editor";
import "./editor.css";

export default async function Page() {
  await requireAdmin();
  return <SiteEditor initial={await getEditorDocument()} />;
}
