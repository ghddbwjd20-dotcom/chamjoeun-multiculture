import { GetObjectCommand } from "@aws-sdk/client-s3";
import { storage, videoBucket } from "@/lib/storage";

// This prefix contains only deliberately public site artwork, never lesson videos.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      id,
    )
  )
    return new Response(null, { status: 404 });
  try {
    // Videos need byte ranges for seeking and Safari playback.
    const range = request.headers.get("range");
    const validRange =
      range && /^bytes=\d*-\d*$/.test(range) ? range : undefined;
    const object = await storage().send(
      new GetObjectCommand({
        Bucket: videoBucket(),
        Key: `site-media/${id}`,
        Range: validRange,
      }),
    );
    if (
      !object.Body ||
      !["image/jpeg", "image/png", "image/webp", "video/mp4"].includes(
        object.ContentType ?? "",
      )
    )
      return new Response(null, { status: 404 });
    const headers: Record<string, string> = {
      "Content-Type": object.ContentType!,
      "Cache-Control": "public,max-age=31536000,immutable",
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
    };
    if (object.ContentLength !== undefined)
      headers["Content-Length"] = String(object.ContentLength);
    if (object.ContentRange) headers["Content-Range"] = object.ContentRange;
    return new Response(
      object.Body.transformToWebStream() as ReadableStream<Uint8Array>,
      { status: object.ContentRange ? 206 : 200, headers },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
