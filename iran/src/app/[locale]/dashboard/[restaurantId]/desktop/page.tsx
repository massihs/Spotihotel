import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/dashboard/app-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { DesktopGallery } from "@/components/site/desktop-gallery";
import { requireRestaurant } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { listDevices } from "@/server/modules/offline/service";
import { can } from "@/server/tenancy";
import { desktopDownloads } from "@/lib/desktop";
import { latestTag, mirrored, warmMirror } from "@/server/modules/desktop/mirror";
import { DesktopPanel } from "../settings/desktop-panel";
import { DownloadCards, type Installer } from "./download-cards";

type Props = PageProps<"/[locale]/dashboard/[restaurantId]/desktop">;

export default function DesktopAppPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-surface-2" />}>
      <DesktopApp params={params} />
    </Suspense>
  );
}

const renderedAt = () => Date.now();

/** The Windows / macOS app: download it first, then link the PCs and see what it looks like. */
async function DesktopApp({ params }: Pick<Props, "params">) {
  const { restaurantId } = await params;
  const ctx = await requireRestaurant(restaurantId, "restaurant.view");
  const [t, devices, tag, winCopy, macCopy] = await Promise.all([
    getTranslations("desktopApp"),
    listDevices(db, ctx),
    latestTag(),
    mirrored("windows"),
    mirrored("mac"),
  ]);
  // The first visit starts copying the installers to the site's disk (Iran mirror).
  warmMirror();
  const links = desktopDownloads();
  const installers: Installer[] = [
    links.windows ? { platform: "windows" as const, href: links.windows, size: winCopy?.size ?? null } : null,
    links.mac ? { platform: "mac" as const, href: links.mac, size: macCopy?.size ?? null } : null,
  ].filter((i) => i !== null);
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <Card>
        <CardHeader title={t("get.title")} description={t("requirements")} />
        <div className="space-y-4 p-5 sm:p-6">
          <DownloadCards installers={installers} version={tag?.replace(/^desktop-v/, "") ?? null} />
          <p className="text-xs text-fg-muted">{t("get.direct")}</p>
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader title={t("linkTitle")} />
        <div className="p-5 sm:p-6">
          <DesktopPanel
            showDownloads={false}
            restaurantId={ctx.restaurant.id}
            readOnly={!can(ctx, "restaurant.manage")}
            downloads={desktopDownloads()}
            now={renderedAt()}
            devices={devices.map((d) => ({
              id: d.id,
              name: d.name,
              lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
              lastSyncAt: d.lastSyncAt?.toISOString() ?? null,
              syncedOrders: d.syncedOrders,
              appVersion: d.appVersion,
            }))}
          />
        </div>
      </Card>
      <section className="mt-8">
        <h2 className="mb-4 text-lg font-bold">{t("screensTitle")}</h2>
        <DesktopGallery caption={(k) => ({ title: t(`shots.${k}`), os: t(`os.${k}`) })} />
      </section>
    </>
  );
}
