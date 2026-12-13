import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { currentUser, rateLimit } from "@/lib/auth";
import { sniffMime } from "@/lib/attachment-storage";
import { storage, videoBucket, storageConfigured } from "@/lib/storage";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host"))
    return NextResponse.json(
      { error: "같은 사이트에서 업로드해 주세요." },
      { status: 403 },
    );
  const user = await currentUser();
  if (user?.role !== "admin")
    return NextResponse.json(
      { error: "관리자 권한이 필요합니다." },
      { status: 403 },
    );
  if (!storageConfigured())
    return NextResponse.json(
      { error: "이미지 저장소가 연결되지 않았습니다." },
      { status: 503 },
    );
  if (!(await rateLimit(`site-media:${user.id}`, 40)))
    return NextResponse.json(
      { error: "잠시 후 다시 시도해 주세요." },
      { status: 429 },
    );
  const length = Number(request.headers.get("content-length"));
  if (!length || length > 5 * 1024 * 1024 + 65536)
    return NextResponse.json(
      { error: "사진은 5MB 이하로 선택해 주세요." },
      { status: 413 },
    );
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024)
      return NextResponse.json(
        { error: "사진은 5MB 이하로 선택해 주세요." },
        { status: 400 },
      );
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = sniffMime(bytes);
    if (!mime?.startsWith("image/"))
      return NextResponse.json(
        { error: "JPG·PNG·WebP 사진만 사용할 수 있습니다." },
        { status: 400 },
      );
    const id = randomUUID();
    await storage().send(
      new PutObjectCommand({
        Bucket: videoBucket(),
        Key: `site-media/${id}`,
        Body: bytes,
        ContentType: mime,
        CacheControl: "public,max-age=31536000,immutable",
      }),
    );
    return NextResponse.json({ url: `/api/site-media/${id}` }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "사진 업로드에 실패했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 },
    );
  }
}
