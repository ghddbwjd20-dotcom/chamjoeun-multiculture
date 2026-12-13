import { GetObjectCommand } from "@aws-sdk/client-s3";
import { storage, videoBucket } from "@/lib/storage";

// This prefix contains only deliberately public site artwork, never lesson videos.
export async function GET(
  _: Request,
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
    const object = await storage().send(
      new GetObjectCommand({ Bucket: videoBucket(), Key: `site-media/${id}` }),
    );
    if (
      !object.Body ||
      !["image/jpeg", "image/png", "image/webp"].includes(
        object.ContentType ?? "",
      )
    )
      return new Response(null, { status: 404 });
    return new Response(
      object.Body.transformToWebStream() as ReadableStream<Uint8Array>,
      {
        headers: {
          "Content-Type": object.ContentType!,
          "Cache-Control": "public,max-age=31536000,immutable",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return new Response(null, { status: 404 });
  }
}
