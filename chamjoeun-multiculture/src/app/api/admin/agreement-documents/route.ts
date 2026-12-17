import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { currentUser, rateLimit } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { sniffMime } from "@/lib/attachment-storage";

const maxSize = 10 * 1024 ** 2;
const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** Adds an original document or photo (PDF/JPG/PNG, 10MB) to an agreement. */
export async function POST(request: NextRequest) {
  if (
    request.headers.get("origin") !==
    new URL(process.env.APP_URL ?? "http://localhost:3000").origin
  )
    return fail("접근할 수 없습니다.", 403);
  const user = await currentUser();
  if (user?.role !== "admin") return fail("관리자 권한이 필요합니다.", 403);
  if (!(await rateLimit(`agreement-file:${user.id}`, 50)))
    return fail("잠시 후 다시 시도해 주세요.", 429);
  const length = Number(request.headers.get("content-length"));
  if (!length || length > maxSize + 65536)
    return fail("파일은 10MB 이하로 등록해 주세요.", 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("파일을 확인해 주세요.", 400);
  }
  const agreementId = form.get("agreementId"),
    file = form.get("file");
  if (
    !z.uuid().safeParse(agreementId).success ||
    !(file instanceof File) ||
    !file.size ||
    file.size > maxSize
  )
    return fail("협약과 10MB 이하의 파일을 확인해 주세요.", 400);
  const [agreement] = await query("SELECT id FROM agreements WHERE id=$1", [
    agreementId,
  ]);
  if (!agreement) return fail("협약을 찾을 수 없습니다.", 404);
  const data = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(data);
  if (
    mime !== "application/pdf" &&
    mime !== "image/jpeg" &&
    mime !== "image/png"
  )
    return fail("PDF, JPG, PNG 파일만 등록할 수 있습니다.", 400);
  const sha256 = createHash("sha256").update(data).digest("hex");
  const name = file.name.replace(/[\x00-\x1f\x7f/\\]/g, "_").slice(0, 180);
  const [duplicate] = await query(
    "SELECT 1 FROM agreement_documents WHERE agreement_id=$1 AND sha256=$2",
    [agreementId, sha256],
  );
  if (duplicate) return fail("같은 파일이 이미 등록되어 있습니다.", 409);
  const id = randomUUID();
  await transaction(async (c) => {
    await c.query(
      "INSERT INTO agreement_documents(id,agreement_id,source_path,original_name,mime_type,sha256,size_bytes,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        id,
        agreementId,
        `admin-upload/${agreementId}/${id}`,
        name,
        mime,
        sha256,
        data.length,
        data,
      ],
    );
    await c.query(
      "INSERT INTO audit_logs(actor_id,action,entity_id,detail) VALUES($1,'업무협약 파일 등록',$2,$3)",
      [user.id, agreementId, JSON.stringify({ file: name })],
    );
  });
  return NextResponse.json({ success: true, id }, { status: 201 });
}
