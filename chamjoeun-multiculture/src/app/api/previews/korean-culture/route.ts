import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { storage, storageConfigured, videoBucket } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Only this deliberately public preview is available without enrollment.
// Paid lesson objects continue to use the existing enrollment checks.
export async function GET() {
  if (!storageConfigured() || !process.env.PREVIEW_VIDEO_KEY)
    return NextResponse.json(
      { error: "소개 영상을 준비하고 있습니다." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const key = process.env.PREVIEW_VIDEO_KEY;
  if (!key.startsWith("previews/korean-culture/") || !key.endsWith(".mp4"))
    return new NextResponse(null, { status: 503 });
  const url = await getSignedUrl(
    storage(),
    new GetObjectCommand({ Bucket: videoBucket(), Key: key }),
    { expiresIn: 3600 },
  );
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
