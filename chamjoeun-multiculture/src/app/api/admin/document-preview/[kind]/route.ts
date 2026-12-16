import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { certificatePdf } from "@/lib/pdf";
/** Renders the saved certificate template with sample data for admins. */
export async function GET(
  _: NextRequest,
  { params }: { params: Promise<{ kind: string }> },
) {
  const user = await currentUser();
  if (user?.role !== "admin") return new NextResponse(null, { status: 403 });
  const { kind } = await params;
  if (kind !== "completion" && kind !== "qualification")
    return new NextResponse(null, { status: 404 });
  const [t] = await query("SELECT * FROM document_templates WHERE kind=$1", [
    kind,
  ]);
  if (!t) return new NextResponse(null, { status: 404 });
  const now = new Date();
  const start = new Date(now.getTime() - 60 * 86400000);
  const bytes = await certificatePdf({
    name: "홍길동",
    courseTitle: "예시 교육과정",
    issuer: t.issuer,
    title: t.title,
    footer: t.footer,
    completedAt: now.toISOString(),
    enrolledAt: start.toISOString(),
    expiresAt: new Date(now.getTime() + 30 * 86400000).toISOString(),
    issuedAt: now.toISOString(),
    number: "SAMPLE",
    version: t.version,
    preview: false,
    sample: true,
    stampPng: t.stamp_png ?? undefined,
  });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="template-preview-${kind}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
