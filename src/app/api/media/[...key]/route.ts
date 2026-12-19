import { parseMediaKey } from "@/lib/media/rules";
import { getObject, StorageNotConfiguredError } from "@/lib/storage/s3";

/**
 * `GET /api/media/<key>`: streams a restaurant image from the private
 * bucket. Only keys of our own shape are served, with the content type taken
 * from the key's extension (never from stored metadata). Keys are unique per
 * upload and never overwritten, so responses are cached for a year by the
 * browser, the CDN and the image optimizer.
 */

const IMMUTABLE = "public, max-age=31536000, s-maxage=31536000, immutable";

function plain(status: number): Response {
  return new Response(null, { status, headers: { "Cache-Control": status === 404 ? "public, max-age=60" : "no-store" } });
}

export async function GET(_request: Request, ctx: RouteContext<"/api/media/[...key]">): Promise<Response> {
  const { key: segments } = await ctx.params;
  const key = segments.join("/");
  const parts = parseMediaKey(key);
  if (!parts) return plain(404);

  try {
    const object = await getObject(key);
    if (!object) return plain(404);
    const headers = new Headers({
      "Content-Type": parts.contentType,
      "Cache-Control": IMMUTABLE,
      "Content-Security-Policy": "default-src 'none'",
    });
    if (object.size !== null) headers.set("Content-Length", String(object.size));
    if (object.etag) headers.set("ETag", object.etag);
    return new Response(object.body, { status: 200, headers });
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) return plain(503);
    console.error("[media] read failed", { name: error instanceof Error ? error.name : typeof error });
    return plain(502);
  }
}
