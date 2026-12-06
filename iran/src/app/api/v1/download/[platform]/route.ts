import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { connection } from "next/server";
import { ensureMirror, githubUrl, INSTALLERS, isPlatform, mirrored } from "@/server/modules/desktop/mirror";

/**
 * GET /api/v1/download/windows · /api/v1/download/mac — the desktop installer.
 * 1. DESKTOP_WINDOWS_URL / DESKTOP_MAC_URL (an https mirror) win when set; "off" hides it.
 * 2. Else the copy on the site's own disk, served from this domain (resumable: Range requests).
 * 3. Else GitHub, while the site makes its copy in the background.
 */
export async function GET(req: Request, { params }: RouteContext<"/api/v1/download/[platform]">) {
  await connection();
  const { platform } = await params;
  if (!isPlatform(platform)) return new Response("Not found", { status: 404 });
  const override = process.env[platform === "windows" ? "DESKTOP_WINDOWS_URL" : "DESKTOP_MAC_URL"];
  if (override === "off") return new Response("Not found", { status: 404 });
  if (override && /^https:\/\//.test(override)) return Response.redirect(override, 302);

  const local = await mirrored(platform);
  if (!local) {
    void ensureMirror(platform);
    return Response.redirect(githubUrl(platform), 302);
  }

  const { file, type } = INSTALLERS[platform];
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${file}"`,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
    ETag: `"${local.tag}-${local.size}"`,
    "X-Content-Type-Options": "nosniff",
  };
  // A broken connection resumes where it stopped instead of starting the 200 MB over.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : local.size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : local.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, local.size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${local.size}` } });
    }
    const body = Readable.toWeb(createReadStream(local.path, { start, end })) as ReadableStream;
    return new Response(body, {
      status: 206,
      headers: {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${local.size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }
  const body = Readable.toWeb(createReadStream(local.path)) as ReadableStream;
  return new Response(body, { headers: { ...headers, "Content-Length": String(local.size) } });
}
