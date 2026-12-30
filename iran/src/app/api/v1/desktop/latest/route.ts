import { connection } from "next/server";
import { latestTag } from "@/server/modules/desktop/mirror";

/**
 * GET /api/v1/desktop/latest — the version of the desktop app that is out, for the app's own
 * update check (it then downloads the installer from /api/v1/download/{windows|mac}, the copy on
 * this site's disk). Public: the version number is no secret.
 */
export async function GET() {
  await connection();
  const tag = await latestTag();
  const version = tag?.replace(/^desktop-v/, "") ?? null;
  return Response.json(
    { version, windows: "/api/v1/download/windows", mac: "/api/v1/download/mac" },
    { headers: { "Cache-Control": "public, max-age=600" } },
  );
}
