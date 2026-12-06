import { Apple, Download } from "@/components/icons";

/** The two installers; nothing when the platform turned the downloads off. */
export function DesktopDownloads({
  downloads,
  labels,
  className,
}: {
  downloads: { windows: string | null; mac: string | null };
  labels: { windows: string; mac: string; soon: string };
  className?: string;
}) {
  if (!downloads.windows && !downloads.mac) return <p className="text-sm text-fg-muted">{labels.soon}</p>;
  return (
    <div className={className ?? "flex flex-wrap gap-3"}>
      {downloads.windows ? (
        <a
          href={downloads.windows}
          className="k-cut inline-flex h-12 items-center gap-2.5 bg-fg px-6 font-semibold text-bg hover:opacity-90"
        >
          <Download className="size-5" aria-hidden="true" />
          {labels.windows}
        </a>
      ) : null}
      {downloads.mac ? (
        <a
          href={downloads.mac}
          className="k-cut inline-flex h-12 items-center gap-2.5 bg-surface px-6 font-semibold text-fg ring-1 ring-border-strong hover:bg-surface-2"
        >
          <Apple className="size-5" aria-hidden="true" />
          {labels.mac}
        </a>
      ) : null}
    </div>
  );
}
