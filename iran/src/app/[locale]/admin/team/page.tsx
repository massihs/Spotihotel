import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/dashboard/app-shell";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requirePlatform } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { listPlatformTeam, platformJournal } from "@/server/modules/admin/team";
import { PLATFORM_ACCESS } from "@/lib/platform-roles";
import { AccessSelect, AddPlatformMemberDialog } from "./team-forms";

export default function AdminTeamPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-surface-2" />}>
      <Team />
    </Suspense>
  );
}

async function Team() {
  const me = await requirePlatform("team");
  const [t, format, team, journal] = await Promise.all([
    getTranslations("admin.team"),
    getFormatter(),
    listPlatformTeam(db),
    platformJournal(db),
  ]);
  const when = (d: Date) => format.dateTime(d, { dateStyle: "medium", timeStyle: "short" });
  const access = (v: unknown) =>
    typeof v === "string" && (PLATFORM_ACCESS as readonly string[]).includes(v)
      ? t(`access.${v as "super"}`)
      : t("none");
  const meta = (j: (typeof journal)[number]) => {
    const m = j.metadata;
    return [
      j.restaurantName,
      m.email,
      m.access ? access(m.access) : "from" in m || "to" in m ? `${access(m.from)} → ${access(m.to)}` : null,
      m.plan ?? m.planCode ?? m.name,
    ]
      .filter((x) => typeof x === "string" && x)
      .join(" · ");
  };

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} actions={<AddPlatformMemberDialog />} />
      <div className="grid gap-4 lg:grid-cols-3">
        {PLATFORM_ACCESS.map((a) => (
          <Card key={a} className="p-4">
            <p className="font-semibold">{t(`access.${a}`)}</p>
            <p className="mt-1 text-sm text-fg-muted">{t(`rights.${a}`)}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title={t("members")} />
        <ul className="divide-y divide-border">
          {team.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {u.fullName} {u.status !== "active" ? <Badge tone="danger">{t("disabled")}</Badge> : null}
                </p>
                <p className="latin-digits truncate text-xs text-fg-subtle" dir="ltr">
                  {u.email}
                </p>
                <p className="text-xs text-fg-subtle">
                  {t("lastLogin")} {u.lastLoginAt ? when(u.lastLoginAt) : t("never")}
                </p>
              </div>
              {u.id === me.id || !u.access ? (
                <Badge tone="accent">
                  {u.access ? t(`access.${u.access}`) : "—"} {u.id === me.id ? `· ${t("you")}` : ""}
                </Badge>
              ) : (
                <AccessSelect userId={u.id} access={u.access} />
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mt-6">
        <CardHeader title={t("journal")} description={t("journalHint")} />
        {journal.length === 0 ? (
          <p className="px-5 py-6 text-sm text-fg-muted">{t("journalEmpty")}</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {journal.map((j) => (
              <li key={j.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-2.5">
                <span className="text-xs text-fg-subtle tabular-nums">{when(j.createdAt)}</span>
                <span className="font-medium">{j.actorName ?? t("system")}</span>
                <span>
                  {t.has(`actions.${j.action.replace(".", "_")}`)
                    ? t(`actions.${j.action.replace(".", "_") as "platform_admin_added"}`)
                    : j.action}
                </span>
                <span className="text-fg-muted" dir="auto">
                  {meta(j)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
