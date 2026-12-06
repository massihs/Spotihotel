import { NextResponse } from "next/server";
import { connection } from "next/server";
import { db } from "@/server/db/client";
import { env } from "@/server/env";
import { getPathname } from "@/i18n/navigation";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { pickDemoTable } from "@/server/modules/guest/demo";

/**
 * GET /demo — try Spotihotel as a guest: opens a room of the demo hotel (or a table of the demo
 * restaurant), the same path as scanning its QR code. Without any demo, the presentation film:
 * the button never leads nowhere.
 */
export async function GET(_req: Request, { params }: RouteContext<"/[locale]/demo">) {
  await connection();
  const { locale } = await params;
  const l = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const token = await pickDemoTable(db).catch(() => null);
  const path = token ? `/t/${token}` : "/videos";
  return NextResponse.redirect(new URL(getPathname({ href: path, locale: l }), env().APP_URL), 303);
}
