import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { currentUser, rateLimit } from "@/lib/auth";
import { sniffMime } from "@/lib/attachment-storage";
import { storage, videoBucket, storageConfigured } from "@/lib/storage";

const maxImage = 5 * 1024 * 1024;
const maxVideo = 60 * 1024 * 1024;
// ISO-BMFF: bytes 4..8 are "ftyp" for MP4 files.
const sniffVideo = (data: Buffer) =>
  data.subarray(4, 8).toString() === "ftyp" ? "video/mp4" : null;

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
  if (!length || length > maxVideo + 65536)
    return NextResponse.json(
      { error: "파일 크기를 확인해 주세요. 사진 5MB, 영상 60MB 이하입니다." },
      { status: 413 },
    );
  try {
    const form = await request.formData();
    const file = form.get("file");
    const video = form.get("kind") === "video";
    const limit = video ? maxVideo : maxImage;
    if (!(file instanceof File) || !file.size || file.size > limit)
      return NextResponse.json(
        {
          error: video
            ? "영상은 60MB 이하 MP4로 선택해 주세요."
            : "사진은 5MB 이하로 선택해 주세요.",
        },
        { status: 400 },
      );
    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = video ? sniffVideo(bytes) : sniffMime(bytes);
    if (video ? mime !== "video/mp4" : !mime?.startsWith("image/"))
      return NextResponse.json(
        {
          error: video
            ? "MP4 영상만 사용할 수 있습니다."
            : "JPG·PNG·WebP 사진만 사용할 수 있습니다.",
        },
        { status: 400 },
      );
    const id = randomUUID();
    await storage().send(
      new PutObjectCommand({
        Bucket: videoBucket(),
        Key: `site-media/${id}`,
        Body: bytes,
        ContentType: mime!,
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
